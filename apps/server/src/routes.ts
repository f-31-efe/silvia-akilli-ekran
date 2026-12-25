import {createEmptyContent} from '@silvia/shared';
import {localAiRouter} from './localAi.js';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import JSZip from 'jszip';
import type {
  AppearanceConfig,
  BrandingConfig,
  ContentData,
  LayoutConfig,
  MediaAsset,
  ServerInfo,
  ToastCommandPayload,
} from '@silvia/shared';
import type { JsonStore } from './store.js';
import type { RealtimeHub } from './socket.js';
import type { SupabaseConfig, SupabaseSyncService } from './supabaseSync.js';

export function getLanAddresses(): string[] {
  const ifaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }
  return addresses;
}

const ALLOWED_MIME_PREFIXES = ['image/', 'video/'];
const ALLOWED_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.mp4',
  '.webm',
]);

const CONTENT_SECTIONS = new Set<keyof ContentData>([
  'announcements',
  'photos',
  'videos',
  'news',
  'bellSchedule',
  'lessons',
  'dutyTeachers',
  'staff',
  'calendarEvents',
  'dormMenus',
  'dormDuties',
]);

export function createApiRouter(
  store: JsonStore,
  hub: RealtimeHub,
  uploadsDir: string,
  port: number,
  startedAtMs: number,
  dataDir = path.join(process.cwd(),'apps','server','data'),
  supabaseSync?: SupabaseSyncService
) {
  const router = express.Router();
  router.use('/local-ai', localAiRouter());
  fs.mkdirSync(uploadsDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTS.has(ext) ? ext : '.bin';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 150 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const mimeOk = ALLOWED_MIME_PREFIXES.some((p) => file.mimetype.startsWith(p));
      if (!mimeOk || !ALLOWED_EXTS.has(ext)) {
        cb(new Error('Yalnızca desteklenen resim (JPG/PNG/WebP/GIF/SVG) veya video (MP4/WebM) dosyaları yüklenebilir.'));
        return;
      }
      cb(null, true);
    },
  });

  // Sağlık ve sunucu ağ bilgisi
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'silvia-akilli-ekran-server', ts: Date.now() });
  });

  router.get('/server-info', (_req: Request, res: Response) => {
    const lanAddresses = getLanAddresses();
    const primaryHost = lanAddresses[0] ?? 'localhost';
    const info: ServerInfo = {
      port,
      hostname: os.hostname(),
      lanAddresses,
      primaryUrl: `http://${primaryHost}:${port}`,
      displayUrlHint: `http://${primaryHost}:${port}/display`,
      version: process.env.npm_package_version || '1.0.0',
      dataDir,
      uploadsDir,
      uptimeSeconds: Math.floor((Date.now() - startedAtMs) / 1000),
      draftVersion: store.getDraft().version,
      publishedVersion: store.getPublished().version,
      publishedAt: store.getPublished().updatedAt,
      hasUnpublishedChanges: store.hasUnpublishedChanges(),
    };
    res.json(info);
  });

  // Taslak (Admin) ve Yayınlanmış (Display) veriler
  router.get('/draft', (_req: Request, res: Response) => {
    res.json({
      snapshot: store.getDraft(),
      publishedVersion: store.getPublished().version,
      publishedAt: store.getPublished().updatedAt,
      hasUnpublishedChanges: store.hasUnpublishedChanges(),
    });
  });

  router.get('/published', (_req: Request, res: Response) => {
    res.json(store.getPublished());
  });

  router.put('/draft/branding', (req: Request, res: Response) => {
    const patch = req.body as Partial<BrandingConfig>;
    const draft = store.updateDraft((d) => ({
      ...d,
      branding: { ...d.branding, ...patch },
    }));
    hub.broadcastDraftStatus();
    res.json({ ok: true, branding: draft.branding, hasUnpublishedChanges: store.hasUnpublishedChanges() });
  });

  router.put('/draft/appearance', (req: Request, res: Response) => {
    const patch = req.body as Partial<AppearanceConfig>;
    const draft = store.updateDraft((d) => ({
      ...d,
      appearance: { ...d.appearance, ...patch },
    }));
    hub.broadcastDraftStatus();
    res.json({ ok: true, appearance: draft.appearance, hasUnpublishedChanges: store.hasUnpublishedChanges() });
  });

  router.put('/draft/layout', (req: Request, res: Response) => {
    const layout = req.body as LayoutConfig;
    if (!layout || !Array.isArray(layout.widgets)) {
      res.status(400).json({ error: 'Geçersiz düzen verisi.' });
      return;
    }
    const draft = store.updateDraft((d) => ({ ...d, layout }));
    hub.broadcastDraftStatus();
    res.json({ ok: true, layout: draft.layout, hasUnpublishedChanges: store.hasUnpublishedChanges() });
  });

  router.put('/draft/content/:section', (req: Request, res: Response) => {
    const section = req.params.section as keyof ContentData;
    if (!CONTENT_SECTIONS.has(section)) {
      res.status(400).json({ error: `Geçersiz içerik bölümü: ${section}` });
      return;
    }
    if (!Array.isArray(req.body)) {
      res.status(400).json({ error: 'İçerik listesi dizi olmalıdır.' });
      return;
    }
    const draft = store.updateDraft((d) => ({
      ...d,
      content: {
        ...d.content,
        [section]: req.body,
      },
    }));
    hub.broadcastDraftStatus();
    res.json({
      ok: true,
      section,
      count: draft.content[section].length,
      hasUnpublishedChanges: store.hasUnpublishedChanges(),
    });
  });

  router.post('/draft/clear-content', (_req: Request, res: Response) => {
    const draft=store.updateDraft(d=>({...d,content:createEmptyContent(),
      layout:{...d.layout,footer:{...d.layout.footer,items:[]}}}));
    hub.broadcastDraftStatus();
    res.json({ok:true,snapshot:draft,hasUnpublishedChanges:store.hasUnpublishedChanges()});
  });

  router.post('/draft/reset', (_req: Request, res: Response) => {
    const draft = store.resetToDefaults();
    hub.broadcastDraftStatus();
    res.json({ ok: true, snapshot: draft, hasUnpublishedChanges: store.hasUnpublishedChanges() });
  });

  // Yayınlama ve geçmiş
  router.post('/publish', (req: Request, res: Response) => {
    const note = typeof req.body?.note === 'string' && req.body.note.trim()
      ? req.body.note.trim()
      : 'Yönetim panelinden yayınlandı';
    const { published, record } = store.publish(note);
    hub.broadcastPublished(published);
    hub.broadcastDraftStatus();
    void supabaseSync?.pushPublished(published);
    res.json({ ok: true, published, record });
  });

  router.get('/publish/history', (_req: Request, res: Response) => {
    const history = store.getHistory().map((r) => ({
      id: r.id,
      version: r.version,
      publishedAt: r.publishedAt,
      note: r.note,
      themeId: r.snapshot.appearance.themeId,
      visibleWidgetCount: r.snapshot.layout.widgets.filter((w) => w.visible).length,
    }));
    res.json(history);
  });

  router.post('/publish/rollback/:recordId', (req: Request, res: Response) => {
    const recordId = Array.isArray(req.params.recordId) ? req.params.recordId[0] : req.params.recordId;
    const result = store.rollback(recordId);
    if (!result) {
      res.status(404).json({ error: 'Yayın geçmişi kaydı bulunamadı.' });
      return;
    }
    hub.broadcastPublished(result.published);
    hub.broadcastDraftStatus();
    void supabaseSync?.pushPublished(result.published);
    res.json({ ok: true, snapshot: result.published, record: result.record });
  });

  // Cihaz eşleme ve yönetimi
  router.get('/devices', (_req: Request, res: Response) => {
    res.json({
      devices: hub.getSanitizedDevices(),
      pending: hub.getPendingPairings(),
    });
  });

  router.post('/pair', (req: Request, res: Response) => {
    const { code, name, location } = req.body as {
      code?: string;
      name?: string;
      location?: string;
    };
    if (!code) {
      res.status(400).json({ error: '6 haneli eşleme kodu gereklidir.' });
      return;
    }
    const result = hub.pairWithCode(code, name ?? 'Akıllı Tahta', location);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      device: {
        ...result.device,
        token: `••••${result.device.token.slice(-6)}`,
      },
    });
  });

  router.patch('/devices/:id', (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { name, location } = req.body as { name?: string; location?: string };
    const updated = store.updateDevice(id, {
      ...(name !== undefined ? { name: name.trim() || 'Akıllı Tahta' } : {}),
      ...(location !== undefined ? { location: location.trim() || undefined } : {}),
    });
    if (!updated) {
      res.status(404).json({ error: 'Cihaz bulunamadı.' });
      return;
    }
    hub.broadcastDevices();
    res.json({ ok: true, device: { ...updated, token: `••••${updated.token.slice(-6)}` } });
  });

  router.delete('/devices/:id', (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    hub.sendCommandToDevice(id, 'unpair');
    const removed = store.removeDevice(id);
    if (!removed) {
      res.status(404).json({ error: 'Cihaz bulunamadı.' });
      return;
    }
    hub.broadcastDevices();
    res.json({ ok: true });
  });

  router.post('/devices/:id/command', (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { command, payload } = req.body as {
      command?: 'reload' | 'toast' | 'unpair' | 'identify';
      payload?: ToastCommandPayload;
    };
    if (!command || !['reload', 'toast', 'unpair', 'identify'].includes(command)) {
      res.status(400).json({ error: 'Geçersiz komut.' });
      return;
    }
    const delivered = hub.sendCommandToDevice(id, command, payload);
    if (command === 'unpair') {
      store.removeDevice(id);
      hub.broadcastDevices();
    }
    res.json({ ok: true, delivered });
  });

  // Medya yükleme / listeleme / silme
  router.get('/media', (_req: Request, res: Response) => {
    res.json(store.getAssets());
  });

  router.post('/media/upload', (req: Request, res: Response) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Dosya yüklenemedi.' });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Dosya seçilmedi.' });
        return;
      }
      const kindParam = typeof req.query.kind === 'string' ? req.query.kind : undefined;
      const isVideo = file.mimetype.startsWith('video/');
      const kind: MediaAsset['kind'] =
        kindParam === 'logo' ? 'logo' : isVideo ? 'video' : 'image';

      const asset: MediaAsset = {
        id: `ast-${crypto.randomUUID().slice(0, 8)}`,
        kind,
        filename: file.filename,
        originalName: file.originalname,
        url: `/uploads/${file.filename}`,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
      };
      store.addAsset(asset);
      res.status(201).json(asset);
    });
  });

  router.delete('/media/:id', (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const removed = store.removeAsset(id);
    if (!removed) {
      res.status(404).json({ error: 'Medya kaydı bulunamadı.' });
      return;
    }
    const targetPath = path.join(uploadsDir, path.basename(removed.filename));
    if (fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
      } catch (err) {
        console.error('[Media] Dosya silinemedi:', err);
      }
    }
    res.json({ ok: true });
  });

  // Tüm verileri JSON yedek olarak dışa / içe aktar
  router.get('/backup/export', (_req: Request, res: Response) => {
    res.setHeader('Content-Disposition', 'attachment; filename="silvia-dfl-yedek.json"');
    res.json({ service: 'silvia-akilli-ekran', ...store.getState() });
  });

  router.post('/backup/import', (req: Request, res: Response) => {
    const incoming = req.body;
    if (incoming?.service === 'silvia-akilli-ekran' && incoming.draft?.layout &&
        incoming.draft?.content && incoming.draft?.appearance &&
        incoming.published?.layout && incoming.published?.content && incoming.published?.appearance &&
        Array.isArray(incoming.publishHistory) && Array.isArray(incoming.devices) && Array.isArray(incoming.assets)) {
      const draft = store.restoreState(incoming);
      hub.broadcastDraftStatus();
      res.json(draft);
      return;
    }
    if (!incoming || !incoming.layout || !incoming.content || !incoming.appearance) {
      res.status(400).json({ error: 'Geçersiz yedek JSON formatı.' });
      return;
    }
    const draft = store.updateDraft(() => ({
      version: store.getDraft().version,
      updatedAt: new Date().toISOString(),
      branding: incoming.branding ?? store.getDraft().branding,
      appearance: incoming.appearance,
      layout: incoming.layout,
      content: incoming.content,
    }));
    hub.broadcastDraftStatus();
    res.json({ ok: true, snapshot: draft });
  });

  // Tam yedek (db.json + uploads/*) ZIP indirme
  router.get('/backup/export-zip', async (_req: Request, res: Response) => {
    try {
      const zip = new JSZip();
      const backupPayload = {
        exportedAt: new Date().toISOString(),
        service: 'silvia-akilli-ekran',
        ...store.getState(),
      };
      zip.file('snapshot.json', JSON.stringify(backupPayload, null, 2));

      if (fs.existsSync(uploadsDir)) {
        const mediaFolder = zip.folder('uploads');
        const files = await fs.promises.readdir(uploadsDir);
        for (const f of files) {
          const full = path.join(uploadsDir, f);
          const stat = await fs.promises.stat(full);
          if (stat.isFile()) {
            const buf = await fs.promises.readFile(full);
            mediaFolder?.file(f, buf);
          }
        }
      }

      const zipBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="silvia-dfl-tam-yedek.zip"');
      res.send(zipBuf);
    } catch (err) {
      console.error('[Backup] ZIP oluşturma hatası:', err);
      res.status(500).json({ error: 'ZIP yedeği oluşturulamadı.' });
    }
  });

  // Tam yedek ZIP geri yükleme
  const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 250 * 1024 * 1024 },
  });

  router.post('/backup/import-zip', (req: Request, res: Response) => {
    memoryUpload.single('file')(req, res, async (err) => {
      if (err || !req.file) {
        res.status(400).json({ error: err?.message || 'Yedek ZIP dosyası seçilmedi.' });
        return;
      }
      try {
        const zip = await JSZip.loadAsync(req.file.buffer);
        const snapFile = zip.file('snapshot.json');
        if (!snapFile) {
          res.status(400).json({ error: 'ZIP arşivinde snapshot.json bulunamadı.' });
          return;
        }
        const parsed = JSON.parse(await snapFile.async('string')) as {
          draft?: {
            branding?: BrandingConfig;
            appearance: AppearanceConfig;
            layout: LayoutConfig;
            content: ContentData;
          };
          assets?: MediaAsset[];
        };
        const incoming = parsed.draft ?? (parsed as unknown as {
          branding?: BrandingConfig;
          appearance: AppearanceConfig;
          layout: LayoutConfig;
          content: ContentData;
        });
        if (!incoming || !incoming.layout || !incoming.content || !incoming.appearance) {
          res.status(400).json({ error: 'ZIP içindeki yedek verisi geçersiz.' });
          return;
        }

        // Medya dosyalarını geri yükle (path traversal korumalı)
        let restoredFiles = 0;
        const uploadsEntries = Object.keys(zip.files).filter(
          (name) => name.startsWith('uploads/') && !zip.files[name].dir
        );
        fs.mkdirSync(uploadsDir, { recursive: true });
        for (const entryName of uploadsEntries) {
          const safeName = path.basename(entryName);
          if (!safeName) continue;
          const fileData = await zip.files[entryName].async('nodebuffer');
          await fs.promises.writeFile(path.join(uploadsDir, safeName), fileData);
          restoredFiles++;
        }

          const full = parsed as unknown as import('./store.js').DatabaseState & { service?: string };
          if (full.service === 'silvia-akilli-ekran' && full.published?.layout &&
              full.published?.content && full.published?.appearance &&
              Array.isArray(full.publishHistory) && Array.isArray(full.devices) && Array.isArray(full.assets)) {
            const draft = store.restoreState(full);
            hub.broadcastDraftStatus();
            res.json({ ok: true, restoredFiles, snapshot: draft });
            return;
          }
          const draft = store.updateDraft(() => ({
            version: store.getDraft().version,
          updatedAt: new Date().toISOString(),
          branding: incoming.branding ?? store.getDraft().branding,
          appearance: incoming.appearance,
          layout: incoming.layout,
          content: incoming.content,
        }));

        if (Array.isArray(parsed.assets)) {
          for (const asset of parsed.assets) {
            if (!store.getAssets().some((a) => a.id === asset.id)) {
              store.addAsset(asset);
            }
          }
        }

        hub.broadcastDraftStatus();
        res.json({ ok: true, restoredFiles, snapshot: draft });
      } catch (zErr) {
        console.error('[Backup] ZIP geri yükleme hatası:', zErr);
        res.status(400).json({ error: 'ZIP dosyası okunamadı veya bozuk.' });
      }
    });
  });

  router.get('/supabase/status', (_req: Request, res: Response) => {
    res.json(supabaseSync?.getStatus() ?? { configured: false, connected: false, state: 'disabled', schoolId: 'dfl-main', url: '', email: '' });
  });

  router.post('/supabase/config', async (req: Request, res: Response) => {
    if (!supabaseSync) { res.status(503).json({ error: 'Senkronizasyon servisi hazır değil.' }); return; }
    const body = req.body as Partial<SupabaseConfig>;
    if (!body.url?.trim() || !body.anonKey?.trim() || !body.email?.trim() || !body.password) {
      res.status(400).json({ error: 'URL, Anon Key, E-posta ve Şifre zorunludur.' });
      return;
    }
    const status = await supabaseSync.saveAndReconnect({
      url: body.url,
      anonKey: body.anonKey,
      email: body.email,
      password: body.password,
      schoolId: body.schoolId || 'dfl-main',
    });
    res.json(status);
  });

  router.delete('/supabase/config', async (_req: Request, res: Response) => {
    if (!supabaseSync) { res.status(503).json({ error: 'Senkronizasyon servisi hazır değil.' }); return; }
    res.json(await supabaseSync.clearConfig());
  });

  return router;
}

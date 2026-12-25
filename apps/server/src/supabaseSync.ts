import fs from 'node:fs';
import path from 'node:path';
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { normalizeSnapshot, type BoardSnapshot } from '@silvia/shared';
import type { JsonStore } from './store.js';
import type { RealtimeHub } from './socket.js';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  email: string;
  password: string;
  schoolId: string;
}

export interface SupabaseStatus {
  configured: boolean;
  connected: boolean;
  state: 'disabled' | 'connecting' | 'connected' | 'error';
  schoolId: string;
  url: string;
  email: string;
  lastError?: string;
  lastSyncAt?: string;
}

const BoardSnapshotSchema = z.object({
  version: z.number().int().positive(),
  updatedAt: z.string(),
  branding: z.record(z.string(), z.unknown()),
  appearance: z.record(z.string(), z.unknown()),
  layout: z.object({
    cols: z.number(),
    rows: z.number(),
    widgets: z.array(z.record(z.string(), z.unknown())),
    header: z.record(z.string(), z.unknown()),
    footer: z.record(z.string(), z.unknown()),
  }),
  content: z.record(z.string(), z.unknown()),
});

export class SupabaseSyncService {
  private readonly configPath: string;
  private readonly store: JsonStore;
  private readonly hub: RealtimeHub;
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private syncTimer: NodeJS.Timeout | null = null;
  private config: SupabaseConfig | null = null;
  private status: SupabaseStatus = {
    configured: false,
    connected: false,
    state: 'disabled',
    schoolId: 'dfl-main',
    url: '',
    email: '',
  };

  constructor(dataDir: string, store: JsonStore, hub: RealtimeHub) {
    this.configPath = path.join(dataDir, 'supabase-config.json');
    this.store = store;
    this.hub = hub;
    this.config = this.loadConfig();
  }

  private loadConfig(): SupabaseConfig | null {
    // Önce yerel config dosyası, yoksa ortam değişkenleri
    if (fs.existsSync(this.configPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.configPath, 'utf-8')) as Partial<SupabaseConfig>;
        if (parsed.url && parsed.anonKey && parsed.email && parsed.password) {
          return {
            url: parsed.url.trim(),
            anonKey: parsed.anonKey.trim(),
            email: parsed.email.trim(),
            password: parsed.password,
            schoolId: (parsed.schoolId || 'dfl-main').trim(),
          };
        }
      } catch {
        // ignore invalid local config
      }
    }

    const url = process.env.SUPABASE_URL?.trim();
    const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
    const email = process.env.SUPABASE_EMAIL?.trim();
    const password = process.env.SUPABASE_PASSWORD;
    const schoolId = (process.env.SUPABASE_SCHOOL_ID || 'dfl-main').trim();
    if (url && anonKey && email && password) {
      return { url, anonKey, email, password, schoolId };
    }
    return null;
  }

  getStatus(): SupabaseStatus {
    return { ...this.status };
  }

  async start(): Promise<void> {
    await this.stop();
    if (!this.config) {
      this.status = {
        configured: false,
        connected: false,
        state: 'disabled',
        schoolId: 'dfl-main',
        url: '',
        email: '',
      };
      return;
    }

    const cfg = this.config;
    this.status = {
      configured: true,
      connected: false,
      state: 'connecting',
      schoolId: cfg.schoolId,
      url: cfg.url,
      email: cfg.email,
    };

    try {
      const client = createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: false, autoRefreshToken: true },
      });
      const { error } = await client.auth.signInWithPassword({
        email: cfg.email,
        password: cfg.password,
      });
      if (error) {
        this.status = { ...this.status, connected: false, state: 'error', lastError: error.message };
        return;
      }

      this.client = client;
      this.status = {
        ...this.status,
        connected: true,
        state: 'connected',
        lastError: undefined,
        lastSyncAt: new Date().toISOString(),
      };

      // İlk cihaz/durum eşitlemesi
      await this.syncDevices();
      this.syncTimer = setInterval(() => {
        void this.syncDevices();
      }, 30_000);

      // Realtime abonelikleri
      this.channel = client
        .channel(`silvia-school-${cfg.schoolId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'silvia_state',
            filter: `school_id=eq.${cfg.schoolId}`,
          },
          (payload) => {
            void this.handleRemoteState(payload.new as Record<string, unknown>);
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'silvia_commands',
            filter: `school_id=eq.${cfg.schoolId}`,
          },
          (payload) => {
            void this.handleRemoteCommand(payload.new as Record<string, unknown>);
          }
        )
        .subscribe();

      console.log(`  Supabase: Bağlandı (school_id=${cfg.schoolId})`);
    } catch (err) {
      this.status = {
        ...this.status,
        connected: false,
        state: 'error',
        lastError: (err as Error).message,
      };
    }
  }

  async stop(): Promise<void> {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
    if (this.channel && this.client) {
      try {
        await this.client.removeChannel(this.channel);
      } catch {
        // ignore
      }
      this.channel = null;
    }
    this.client = null;
  }

  async saveAndReconnect(cfg: SupabaseConfig): Promise<SupabaseStatus> {
    const clean: SupabaseConfig = {
      url: cfg.url.trim(),
      anonKey: cfg.anonKey.trim(),
      email: cfg.email.trim(),
      password: cfg.password,
      schoolId: (cfg.schoolId || 'dfl-main').trim(),
    };
    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(clean, null, 2), 'utf-8');
    this.config = clean;
    await this.start();
    return this.getStatus();
  }

  async clearConfig(): Promise<SupabaseStatus> {
    await this.stop();
    if (fs.existsSync(this.configPath)) {
      try {
        fs.unlinkSync(this.configPath);
      } catch {
        // ignore
      }
    }
    this.config = null;
    this.status = {
      configured: false,
      connected: false,
      state: 'disabled',
      schoolId: 'dfl-main',
      url: '',
      email: '',
    };
    return this.getStatus();
  }

  async pushPublished(snapshot: BoardSnapshot): Promise<void> {
    if (!this.client || !this.config || !this.status.connected) return;
    try {
      const { error } = await this.client.from('silvia_state').upsert(
        {
          school_id: this.config.schoolId,
          version: snapshot.version,
          payload: snapshot,
          updated_at: snapshot.updatedAt || new Date().toISOString(),
        },
        { onConflict: 'school_id' }
      );
      if (error) {
        this.status.lastError = error.message;
        return;
      }
      this.status.lastSyncAt = new Date().toISOString();
    } catch (err) {
      this.status.lastError = (err as Error).message;
    }
  }

  private async syncDevices(): Promise<void> {
    if (!this.client || !this.config || !this.status.connected) return;
    const devices = this.store.getDevices();
    if (devices.length === 0) return;
    const activeTheme = this.store.getPublished().appearance.themeId;
    const rows = devices.map((d) => ({
      device_id: d.id,
      school_id: this.config!.schoolId,
      name: d.name,
      status: d.online ? 'online' : 'offline',
      version: d.currentVersion ?? this.store.getPublished().version,
      resolution: d.resolution ?? null,
      active_theme: activeTheme,
      last_seen: d.lastSeenAt,
    }));
    try {
      const { error } = await this.client.from('silvia_devices').upsert(rows, { onConflict: 'device_id' });
      if (!error) this.status.lastSyncAt = new Date().toISOString();
    } catch {
      // ignore transient network errors
    }
  }

  private async handleRemoteState(row: Record<string, unknown>): Promise<void> {
    if (!row || typeof row !== 'object') return;
    const remoteVersion = Number(row.version ?? 0);
    if (!Number.isFinite(remoteVersion) || remoteVersion <= this.store.getPublished().version) {
      return;
    }

    const parsed = BoardSnapshotSchema.safeParse(row.payload);
    if (!parsed.success) {
      this.status.lastError = `Geçersiz uzak yayın şeması: ${parsed.error.issues[0]?.message ?? 'bilinmiyor'}`;
      return;
    }

    const normalized = normalizeSnapshot(parsed.data as unknown as BoardSnapshot);
    normalized.version = remoteVersion;
    normalized.updatedAt = typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString();

    this.store.updateDraft(() => structuredClone(normalized));
    const { published } = this.store.publish('Uzaktan (Supabase) yayınlandı');
    this.hub.broadcastPublished(published);
    this.hub.broadcastDraftStatus();
    this.status.lastSyncAt = new Date().toISOString();
  }

  private async handleRemoteCommand(row: Record<string, unknown>): Promise<void> {
    if (!this.client || !row || row.status !== 'pending') return;
    const id = row.id;
    const command = String(row.command ?? '');
    const targetDeviceId = typeof row.target_device_id === 'string' && row.target_device_id.trim()
      ? row.target_device_id.trim()
      : null;
    const payload = (row.payload ?? {}) as { message?: string; title?: string; recordId?: string };

    let ok = true;
    let result = 'Uygulandı';

    try {
      const sendToTargets = (cmd: 'reload' | 'toast' | 'unpair' | 'identify', p?: { message: string; title?: string; durationSeconds?: number }) => {
        if (targetDeviceId) {
          return this.hub.sendCommandToDevice(targetDeviceId, cmd, p);
        }
        return this.hub.sendCommandToAll(cmd, p) > 0;
      };

      switch (command) {
        case 'ekran_yenile':
          ok = sendToTargets('reload');
          result = ok ? 'Yenileme komutu gönderildi' : 'Çevrimiçi ekran bulunamadı';
          break;
        case 'ekran_karart':
          ok = sendToTargets('toast', {
            title: 'Ekran Karartıldı',
            message: payload.message || 'Ekran uzaktan yönetimle geçici olarak karartıldı.',
            durationSeconds: 3600,
          });
          result = ok ? 'Karartma mesajı gönderildi' : 'Çevrimiçi ekran bulunamadı';
          break;
        case 'ekran_ac':
          ok = sendToTargets('reload');
          result = ok ? 'Ekran uyandırıldı' : 'Çevrimiçi ekran bulunamadı';
          break;
        case 'test_mesaji':
          ok = sendToTargets('toast', {
            title: payload.title || 'Uzaktan Bildirim',
            message: payload.message || 'Test mesajı',
            durationSeconds: 10,
          });
          result = ok ? 'Test mesajı iletildi' : 'Çevrimiçi ekran bulunamadı';
          break;
        case 'geri_al': {
          const hist = this.store.getHistory();
          const targetId = payload.recordId || hist[1]?.id;
          if (!targetId) {
            ok = false;
            result = 'Geri dönülecek önceki sürüm yok';
          } else {
            const rolled = this.store.rollback(targetId);
            if (!rolled) {
              ok = false;
              result = 'Sürüm kaydı bulunamadı';
            } else {
              this.hub.broadcastPublished(rolled.published);
              this.hub.broadcastDraftStatus();
              await this.pushPublished(rolled.published);
              result = `v${rolled.published.version} olarak geri alındı`;
            }
          }
          break;
        }
        default:
          ok = false;
          result = `Bilinmeyen komut: ${command}`;
      }
    } catch (err) {
      ok = false;
      result = (err as Error).message;
    }

    try {
      await this.client
        .from('silvia_commands')
        .update({ status: ok ? 'applied' : 'error', result })
        .eq('id', id);
      this.status.lastSyncAt = new Date().toISOString();
    } catch {
      // ignore
    }
  }
}

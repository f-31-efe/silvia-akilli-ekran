import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createDefaultSnapshot,
  normalizeSnapshot,
  type BoardSnapshot,
  type MediaAsset,
  type PairedDevice,
  type PublishRecord,
} from '@silvia/shared';

export interface DatabaseState {
  draft: BoardSnapshot;
  published: BoardSnapshot;
  publishHistory: PublishRecord[];
  devices: PairedDevice[];
  assets: MediaAsset[];
}

export class JsonStore {
  private readonly dataDir: string;
  private readonly dbPath: string;
  private readonly tmpPath: string;
  private state: DatabaseState;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(dataDir: string) {
    this.dataDir = dataDir;
    this.dbPath = path.join(dataDir, 'db.json');
    this.tmpPath = path.join(dataDir, 'db.json.tmp');
    fs.mkdirSync(dataDir, { recursive: true });
    this.state = this.loadInitialState();
  }

  private loadInitialState(): DatabaseState {
    if (fs.existsSync(this.dbPath)) {
      try {
        const raw = fs.readFileSync(this.dbPath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        if (parsed.draft && parsed.published) {
          // Sunucu yeniden başlatıldığında tüm cihazlar başlangıçta çevrimdışıdır
          const devices = (parsed.devices ?? []).map((d) => ({ ...d, online: false }));
          return {
            draft: normalizeSnapshot(parsed.draft),
            published: normalizeSnapshot(parsed.published),
            publishHistory: (parsed.publishHistory ?? []).map(r=>({...r,snapshot:normalizeSnapshot(r.snapshot)})),
            devices,
            assets: parsed.assets ?? [],
          };
        }
      } catch (err) {
        console.error('[Store] db.json okunamadı, yedeklenip sıfırlanıyor:', err);
        const backupPath = `${this.dbPath}.corrupt-${Date.now()}`;
        try {
          fs.copyFileSync(this.dbPath, backupPath);
        } catch {
          // ignore
        }
      }
    }

    const seed = normalizeSnapshot(createDefaultSnapshot());
    const published = structuredClone(seed);
    const initialState: DatabaseState = {
      draft: seed,
      published,
      publishHistory: [
        {
          id: `pub-${crypto.randomUUID().slice(0, 8)}`,
          version: published.version,
          publishedAt: published.updatedAt,
          note: 'İlk kurulum varsayılan yayını',
          snapshot: structuredClone(published),
        },
      ],
      devices: [],
      assets: [],
    };
    this.persistSync(initialState);
    return initialState;
  }

  private persistSync(data: DatabaseState): void {
    fs.writeFileSync(this.tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(this.tmpPath, this.dbPath);
  }

  private schedulePersist(): void {
    const serialized = JSON.stringify(this.state, null, 2);
    this.writeQueue = this.writeQueue
      .then(async () => {
        await fs.promises.writeFile(this.tmpPath, serialized, 'utf-8');
        await fs.promises.rename(this.tmpPath, this.dbPath);
      })
      .catch((err) => {
        console.error('[Store] Atomik yazma hatası:', err);
      });
  }

  restoreState(state: DatabaseState): BoardSnapshot {
    this.state = {
      ...structuredClone(state),
      draft: normalizeSnapshot(state.draft), published: normalizeSnapshot(state.published),
      publishHistory: state.publishHistory.map(r=>({...r,snapshot:normalizeSnapshot(r.snapshot)})),
      devices: state.devices.map((device) => ({ ...device, online: false })),
    };
    this.schedulePersist();
    return this.state.draft;
  }

  getState(): DatabaseState {
    return this.state;
  }

  getDraft(): BoardSnapshot {
    return this.state.draft;
  }

  getPublished(): BoardSnapshot {
    return this.state.published;
  }

  getHistory(): PublishRecord[] {
    return this.state.publishHistory;
  }

  getDevices(): PairedDevice[] {
    return this.state.devices;
  }

  getAssets(): MediaAsset[] {
    return this.state.assets;
  }

  hasUnpublishedChanges(): boolean {
    const a = { ...this.state.draft, updatedAt: '', version: 0 };
    const b = { ...this.state.published, updatedAt: '', version: 0 };
    return JSON.stringify(a) !== JSON.stringify(b);
  }

  updateDraft(updater: (draft: BoardSnapshot) => BoardSnapshot): BoardSnapshot {
    const next = normalizeSnapshot(updater(structuredClone(this.state.draft)));
    next.updatedAt = new Date().toISOString();
    this.state.draft = next;
    this.schedulePersist();
    return this.state.draft;
  }

  publish(note = 'Yönetim panelinden yayınlandı'): {
    published: BoardSnapshot;
    record: PublishRecord;
  } {
    const nextVersion = this.state.published.version + 1;
    const now = new Date().toISOString();
    const published = structuredClone(this.state.draft);
    published.version = nextVersion;
    published.updatedAt = now;

    this.state.draft = structuredClone(published);
    this.state.published = published;

    const record: PublishRecord = {
      id: `pub-${crypto.randomUUID().slice(0, 8)}`,
      version: nextVersion,
      publishedAt: now,
      note,
      snapshot: structuredClone(published),
    };
    this.state.publishHistory = [record, ...this.state.publishHistory].slice(0, 20);
    this.schedulePersist();
    return { published, record };
  }

  rollback(recordId: string): { published: BoardSnapshot; record: PublishRecord } | null {
    const found = this.state.publishHistory.find((r) => r.id === recordId);
    if (!found) return null;
    const nextVersion = this.state.published.version + 1;
    const now = new Date().toISOString();
    const restored = structuredClone(found.snapshot);
    restored.version = nextVersion;
    restored.updatedAt = now;

    this.state.draft = structuredClone(restored);
    this.state.published = restored;

    const newRecord: PublishRecord = {
      id: `pub-${crypto.randomUUID().slice(0, 8)}`,
      version: nextVersion,
      publishedAt: now,
      note: `v${found.version} sürümüne geri dönüldü`,
      snapshot: structuredClone(restored),
    };
    this.state.publishHistory = [newRecord, ...this.state.publishHistory].slice(0, 20);
    this.schedulePersist();
    return { published: restored, record: newRecord };
  }

  resetToDefaults(): BoardSnapshot {
    const seed = createDefaultSnapshot();
    seed.version = this.state.draft.version;
    this.state.draft = seed;
    this.schedulePersist();
    return this.state.draft;
  }

  addDevice(device: PairedDevice): PairedDevice {
    this.state.devices.push(device);
    this.schedulePersist();
    return device;
  }

  findDeviceByToken(token: string): PairedDevice | undefined {
    return this.state.devices.find((d) => d.token === token);
  }

  findDeviceById(id: string): PairedDevice | undefined {
    return this.state.devices.find((d) => d.id === id);
  }

  updateDevice(id: string, patch: Partial<PairedDevice>): PairedDevice | null {
    const idx = this.state.devices.findIndex((d) => d.id === id);
    if (idx === -1) return null;
    this.state.devices[idx] = { ...this.state.devices[idx], ...patch };
    this.schedulePersist();
    return this.state.devices[idx];
  }

  removeDevice(id: string): PairedDevice | null {
    const idx = this.state.devices.findIndex((d) => d.id === id);
    if (idx === -1) return null;
    const [removed] = this.state.devices.splice(idx, 1);
    this.schedulePersist();
    return removed;
  }

  addAsset(asset: MediaAsset): MediaAsset {
    this.state.assets.unshift(asset);
    this.schedulePersist();
    return asset;
  }

  removeAsset(id: string): MediaAsset | null {
    const idx = this.state.assets.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const [removed] = this.state.assets.splice(idx, 1);
    this.schedulePersist();
    return removed;
  }

  async flush(): Promise<void> {
    await this.writeQueue;
  }
}

import crypto from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import type {
  BoardSnapshot,
  PairedDevice,
  PendingPairing,
  ToastCommandPayload,
} from '@silvia/shared';
import type { JsonStore } from './store.js';

const PAIRING_TTL_MS = 10 * 60 * 1000; // 10 dakika

export class RealtimeHub {
  private readonly io: Server;
  private readonly store: JsonStore;
  private readonly pendingByCode = new Map<string, PendingPairing>();
  private readonly socketToCode = new Map<string, string>();
  private readonly deviceIdToSocket = new Map<string, Socket>();
  private readonly socketToDeviceId = new Map<string, string>();
  private readonly cleanupTimer: NodeJS.Timeout;

  constructor(io: Server, store: JsonStore) {
    this.io = io;
    this.store = store;
    this.cleanupTimer = setInterval(() => this.pruneExpiredCodes(), 30_000);
    this.setupListeners();
  }

  dispose(): void {
    clearInterval(this.cleanupTimer);
  }

  private sanitizeDevice(device: PairedDevice): Omit<PairedDevice, 'token'> & { token: string } {
    // Admin panelinde token'ın sadece maskeli son kısmı yerine id ile yönetim yapılır
    return {
      ...device,
      token: device.token ? `••••${device.token.slice(-6)}` : '',
    };
  }

  getSanitizedDevices() {
    return this.store.getDevices().map((d) => this.sanitizeDevice(d));
  }

  getPendingPairings(): PendingPairing[] {
    this.pruneExpiredCodes();
    return Array.from(this.pendingByCode.values());
  }

  private generateUniqueCode(): string {
    for (let i = 0; i < 40; i++) {
      const code = String(crypto.randomInt(100000, 1000000));
      if (!this.pendingByCode.has(code)) return code;
    }
    return String(Date.now()).slice(-6);
  }

  private pruneExpiredCodes(): void {
    const now = Date.now();
    let changed = false;
    for (const [code, entry] of this.pendingByCode.entries()) {
      if (new Date(entry.expiresAt).getTime() <= now) {
        this.pendingByCode.delete(code);
        this.socketToCode.delete(entry.socketId);
        changed = true;
      }
    }
    if (changed) {
      this.broadcastPendingPairings();
    }
  }

  broadcastPendingPairings(): void {
    this.io.to('admins').emit('admin:pending-pairings', this.getPendingPairings());
  }

  broadcastDevices(): void {
    this.io.to('admins').emit('admin:devices', this.getSanitizedDevices());
  }

  broadcastPublished(snapshot: BoardSnapshot): void {
    this.io.to('displays').emit('display:snapshot', snapshot);
    this.io.to('admins').emit('admin:published', {
      version: snapshot.version,
      updatedAt: snapshot.updatedAt,
      hasUnpublishedChanges: this.store.hasUnpublishedChanges(),
    });
  }

  broadcastDraftStatus(): void {
    this.io.to('admins').emit('admin:draft-status', {
      draftVersion: this.store.getDraft().version,
      draftUpdatedAt: this.store.getDraft().updatedAt,
      publishedVersion: this.store.getPublished().version,
      hasUnpublishedChanges: this.store.hasUnpublishedChanges(),
    });
  }

  pairWithCode(
    rawCode: string,
    name: string,
    location?: string
  ): { ok: true; device: PairedDevice } | { ok: false; error: string } {
    this.pruneExpiredCodes();
    const code = rawCode.replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(code)) {
      return { ok: false, error: 'Eşleme kodu 6 haneli rakam olmalıdır.' };
    }
    const pending = this.pendingByCode.get(code);
    if (!pending) {
      return { ok: false, error: 'Geçersiz veya süresi dolmuş eşleme kodu.' };
    }

    const token = crypto.randomBytes(24).toString('hex');
    const now = new Date().toISOString();
    const device: PairedDevice = {
      id: `dev-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim() || 'Akıllı Tahta',
      token,
      location: location?.trim() || undefined,
      pairedAt: now,
      lastSeenAt: now,
      online: true,
      resolution: pending.resolution,
      userAgent: pending.userAgent,
      ip: pending.ip,
      currentVersion: this.store.getPublished().version,
      appState: 'active',
    };

    this.store.addDevice(device);
    this.pendingByCode.delete(code);
    this.socketToCode.delete(pending.socketId);

    const displaySocket = this.io.sockets.sockets.get(pending.socketId);
    if (displaySocket) {
      displaySocket.join('displays');
      this.deviceIdToSocket.set(device.id, displaySocket);
      this.socketToDeviceId.set(displaySocket.id, device.id);
      displaySocket.emit('display:paired', {
        deviceId: device.id,
        deviceName: device.name,
        token: device.token,
        snapshot: this.store.getPublished(),
      });
    } else {
      this.store.updateDevice(device.id, { online: false });
    }

    this.broadcastPendingPairings();
    this.broadcastDevices();
    return { ok: true, device };
  }

  sendCommandToDevice(
    deviceId: string,
    command: 'reload' | 'toast' | 'unpair' | 'identify',
    payload?: ToastCommandPayload
  ): boolean {
    const socket = this.deviceIdToSocket.get(deviceId);
    if (command === 'unpair') {
      if (socket) {
        socket.emit('display:unpaired', {
          reason: 'Yönetim panelinden eşleme kaldırıldı.',
        });
        socket.leave('displays');
        this.socketToDeviceId.delete(socket.id);
        this.deviceIdToSocket.delete(deviceId);
      }
      return true;
    }

    if (!socket) return false;
    socket.emit('display:command', { command, payload, ts: Date.now() });
    return true;
  }

  sendCommandToAll(
    command: 'reload' | 'toast' | 'unpair' | 'identify',
    payload?: ToastCommandPayload
  ): number {
    let count = 0;
    for (const [, socket] of this.deviceIdToSocket.entries()) {
      socket.emit('display:command', { command, payload, ts: Date.now() });
      count++;
    }
    return count;
  }

  private setupListeners(): void {
    this.io.on('connection', (socket) => {
      const clientIp =
        (socket.handshake.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
        socket.handshake.address?.replace('::ffff:', '') ||
        'bilinmiyor';

      socket.on('admin:join', () => {
        socket.join('admins');
        socket.emit('admin:devices', this.getSanitizedDevices());
        socket.emit('admin:pending-pairings', this.getPendingPairings());
        socket.emit('admin:draft-status', {
          draftVersion: this.store.getDraft().version,
          draftUpdatedAt: this.store.getDraft().updatedAt,
          publishedVersion: this.store.getPublished().version,
          hasUnpublishedChanges: this.store.hasUnpublishedChanges(),
        });
      });

      socket.on(
        'display:request-pairing',
        (meta: { resolution?: string; userAgent?: string } = {}) => {
          const existingCode = this.socketToCode.get(socket.id);
          if (existingCode && this.pendingByCode.has(existingCode)) {
            const existing = this.pendingByCode.get(existingCode)!;
            socket.emit('display:pairing-code', existing);
            return;
          }

          const code = this.generateUniqueCode();
          const now = Date.now();
          const pending: PendingPairing = {
            code,
            socketId: socket.id,
            createdAt: new Date(now).toISOString(),
            expiresAt: new Date(now + PAIRING_TTL_MS).toISOString(),
            resolution: meta.resolution,
            userAgent: meta.userAgent,
            ip: clientIp,
          };
          this.pendingByCode.set(code, pending);
          this.socketToCode.set(socket.id, code);

          socket.emit('display:pairing-code', pending);
          this.broadcastPendingPairings();
        }
      );

      socket.on(
        'display:auth',
        (payload: {
          token?: string;
          resolution?: string;
          userAgent?: string;
          currentVersion?: number;
        }) => {
          const token = payload?.token;
          if (!token) {
            socket.emit('display:auth-failed', { reason: 'Token eksik' });
            return;
          }
          const device = this.store.findDeviceByToken(token);
          if (!device) {
            socket.emit('display:auth-failed', { reason: 'Cihaz eşlemesi bulunamadı' });
            return;
          }

          const prevSocket = this.deviceIdToSocket.get(device.id);
          if (prevSocket && prevSocket.id !== socket.id) {
            this.socketToDeviceId.delete(prevSocket.id);
          }

          socket.join('displays');
          this.deviceIdToSocket.set(device.id, socket);
          this.socketToDeviceId.set(socket.id, device.id);

          const updated = this.store.updateDevice(device.id, {
            online: true,
            lastSeenAt: new Date().toISOString(),
            resolution: payload.resolution ?? device.resolution,
            userAgent: payload.userAgent ?? device.userAgent,
            ip: clientIp,
            currentVersion: this.store.getPublished().version,
            appState: 'active',
          });

          socket.emit('display:auth-ok', {
            deviceId: device.id,
            deviceName: updated?.name ?? device.name,
            snapshot: this.store.getPublished(),
          });
          this.broadcastDevices();
        }
      );

      socket.on(
        'display:heartbeat',
        (meta: {
          resolution?: string;
          currentVersion?: number;
          appState?: 'pairing' | 'active' | 'splash';
        }) => {
          const deviceId = this.socketToDeviceId.get(socket.id);
          if (!deviceId) return;
          this.store.updateDevice(deviceId, {
            online: true,
            lastSeenAt: new Date().toISOString(),
            resolution: meta?.resolution,
            currentVersion: meta?.currentVersion,
            appState: meta?.appState ?? 'active',
            ip: clientIp,
          });
          this.broadcastDevices();
        }
      );

      socket.on('disconnect', () => {
        const pendingCode = this.socketToCode.get(socket.id);
        if (pendingCode) {
          this.pendingByCode.delete(pendingCode);
          this.socketToCode.delete(socket.id);
          this.broadcastPendingPairings();
        }

        const deviceId = this.socketToDeviceId.get(socket.id);
        if (deviceId) {
          this.socketToDeviceId.delete(socket.id);
          if (this.deviceIdToSocket.get(deviceId)?.id === socket.id) {
            this.deviceIdToSocket.delete(deviceId);
            this.store.updateDevice(deviceId, {
              online: false,
              lastSeenAt: new Date().toISOString(),
            });
            this.broadcastDevices();
          }
        }
      });
    });
  }
}

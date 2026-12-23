import type { BoardSnapshot } from '@silvia/shared';

const KEY_TOKEN = 'silvia.display.deviceToken';
const KEY_DEVICE_ID = 'silvia.display.deviceId';
const KEY_DEVICE_NAME = 'silvia.display.deviceName';
const KEY_SERVER_URL = 'silvia.display.serverUrl';
const KEY_CACHED_SNAPSHOT = 'silvia.display.cachedSnapshot';

export interface StoredDeviceAuth {
  token: string;
  deviceId: string;
  deviceName: string;
}

export function getDefaultServerUrl(): string {
  const saved = localStorage.getItem(KEY_SERVER_URL);
  if (saved && saved.trim()) return saved.replace(/\/+$/, '');
  // Vite dev ortamında proxy veya aynı origin kullan
  if (window.location.port === '5173') {
    return window.location.origin;
  }
  return window.location.origin;
}

export function setServerUrl(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (cleaned) {
    localStorage.setItem(KEY_SERVER_URL, cleaned);
  } else {
    localStorage.removeItem(KEY_SERVER_URL);
  }
}

export function getStoredAuth(): StoredDeviceAuth | null {
  const token = localStorage.getItem(KEY_TOKEN);
  const deviceId = localStorage.getItem(KEY_DEVICE_ID);
  const deviceName = localStorage.getItem(KEY_DEVICE_NAME) ?? 'Akıllı Tahta';
  if (!token || !deviceId) return null;
  return { token, deviceId, deviceName };
}

export function saveStoredAuth(auth: StoredDeviceAuth): void {
  localStorage.setItem(KEY_TOKEN, auth.token);
  localStorage.setItem(KEY_DEVICE_ID, auth.deviceId);
  localStorage.setItem(KEY_DEVICE_NAME, auth.deviceName);
}

export function clearStoredAuth(): void {
  localStorage.removeItem(KEY_TOKEN);
  localStorage.removeItem(KEY_DEVICE_ID);
  localStorage.removeItem(KEY_DEVICE_NAME);
}

export function getCachedSnapshot(): BoardSnapshot | null {
  try {
    const raw = localStorage.getItem(KEY_CACHED_SNAPSHOT);
    if (!raw) return null;
    return JSON.parse(raw) as BoardSnapshot;
  } catch {
    return null;
  }
}

export function saveCachedSnapshot(snapshot: BoardSnapshot): void {
  try {
    localStorage.setItem(KEY_CACHED_SNAPSHOT, JSON.stringify(snapshot));
  } catch {
    // Depolama kotası dolarsa sessizce geç
  }
}

export function resolveMediaUrl(url: string | undefined, serverUrl: string): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  if (url.startsWith('/branding/')) {
    return `.${url}`;
  }
  if (url.startsWith('/uploads/')) {
    return `${serverUrl}${url}`;
  }
  return url;
}

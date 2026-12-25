import type {
  AppearanceConfig,
  BoardSnapshot,
  BrandingConfig,
  ContentData,
  LayoutConfig,
  MediaAsset,
  PairedDevice,
  PendingPairing,
  ServerInfo,
  ThemeId,
  ToastCommandPayload,
} from '@silvia/shared';

export interface DraftResponse {
  snapshot: BoardSnapshot;
  publishedVersion: number;
  publishedAt: string;
  hasUnpublishedChanges: boolean;
}

export interface PublishHistorySummary {
  id: string;
  version: number;
  publishedAt: string;
  note: string;
  themeId: ThemeId;
  visibleWidgetCount: number;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `İstek başarısız (${res.status})`);
  }
  return data as T;
}

export const api = {
  getServerInfo: () => requestJson<ServerInfo>('/api/server-info'),
  getDraft: () => requestJson<DraftResponse>('/api/draft'),
  updateBranding: (patch: Partial<BrandingConfig>) =>
    requestJson<{ ok: boolean; branding: BrandingConfig; hasUnpublishedChanges: boolean }>(
      '/api/draft/branding',
      { method: 'PUT', body: JSON.stringify(patch) }
    ),
  updateAppearance: (patch: Partial<AppearanceConfig>) =>
    requestJson<{ ok: boolean; appearance: AppearanceConfig; hasUnpublishedChanges: boolean }>(
      '/api/draft/appearance',
      { method: 'PUT', body: JSON.stringify(patch) }
    ),
  updateLayout: (layout: LayoutConfig) =>
    requestJson<{ ok: boolean; layout: LayoutConfig; hasUnpublishedChanges: boolean }>(
      '/api/draft/layout',
      { method: 'PUT', body: JSON.stringify(layout) }
    ),
  updateContentSection: <K extends keyof ContentData>(section: K, items: ContentData[K]) =>
    requestJson<{ ok: boolean; section: K; count: number; hasUnpublishedChanges: boolean }>(
      `/api/draft/content/${section}`,
      { method: 'PUT', body: JSON.stringify(items) }
    ),
  clearContent: () => requestJson<{ok:boolean;snapshot:BoardSnapshot;hasUnpublishedChanges:boolean}>(
    '/api/draft/clear-content',{method:'POST'}),
  resetDraft: () =>
    requestJson<{ ok: boolean; snapshot: BoardSnapshot; hasUnpublishedChanges: boolean }>(
      '/api/draft/reset',
      { method: 'POST' }
    ),
  publish: (note?: string) =>
    requestJson<{ ok: boolean; published: BoardSnapshot; record: PublishHistorySummary }>(
      '/api/publish',
      { method: 'POST', body: JSON.stringify({ note }) }
    ),
  getPublishHistory: () => requestJson<PublishHistorySummary[]>('/api/publish/history'),
  rollback: (recordId: string) =>
    requestJson<{ ok: boolean; snapshot: BoardSnapshot }>(`/api/publish/rollback/${recordId}`, {
      method: 'POST',
    }),
  getDevices: () =>
    requestJson<{ devices: PairedDevice[]; pending: PendingPairing[] }>('/api/devices'),
  pairDevice: (code: string, name: string, location?: string) =>
    requestJson<{ ok: boolean; device: PairedDevice }>('/api/pair', {
      method: 'POST',
      body: JSON.stringify({ code, name, location }),
    }),
  renameDevice: (id: string, name: string, location?: string) =>
    requestJson<{ ok: boolean; device: PairedDevice }>(`/api/devices/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name, location }),
    }),
  deleteDevice: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/devices/${id}`, { method: 'DELETE' }),
  sendDeviceCommand: (
    id: string,
    command: 'reload' | 'toast' | 'unpair' | 'identify',
    payload?: ToastCommandPayload
  ) =>
    requestJson<{ ok: boolean; delivered: boolean }>(`/api/devices/${id}/command`, {
      method: 'POST',
      body: JSON.stringify({ command, payload }),
    }),
  getMedia: () => requestJson<MediaAsset[]>('/api/media'),
  uploadMedia: async (file: File, kind?: 'image' | 'video' | 'logo'): Promise<MediaAsset> => {
    const formData = new FormData();
    formData.append('file', file);
    const qs = kind ? `?kind=${kind}` : '';
    const res = await fetch(`/api/media/upload${qs}`, { method: 'POST', body: formData });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || 'Dosya yüklenemedi.');
    }
    return data as MediaAsset;
  },
  deleteMedia: (id: string) => requestJson<{ ok: boolean }>(`/api/media/${id}`, { method: 'DELETE' }),
  importBackup: (snapshot: BoardSnapshot) =>
    requestJson<{ ok: boolean; snapshot: BoardSnapshot }>('/api/backup/import', {
      method: 'POST',
      body: JSON.stringify(snapshot),
    }),
  importBackupZip: async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/backup/import-zip', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || 'ZIP yedeği yüklenemedi.');
    }
    return data as { ok: boolean; restoredFiles: number; snapshot: BoardSnapshot };
  },
  getSupabaseStatus: () =>
    requestJson<{
      configured: boolean;
      connected: boolean;
      state: 'disabled' | 'connecting' | 'connected' | 'error';
      schoolId: string;
      url: string;
      email: string;
      lastError?: string;
      lastSyncAt?: string;
    }>('/api/supabase/status'),
  saveSupabaseConfig: (cfg: { url: string; anonKey: string; email: string; password: string; schoolId: string }) =>
    requestJson<{
      configured: boolean;
      connected: boolean;
      state: 'disabled' | 'connecting' | 'connected' | 'error';
      schoolId: string;
      url: string;
      email: string;
      lastError?: string;
      lastSyncAt?: string;
    }>('/api/supabase/config', { method: 'POST', body: JSON.stringify(cfg) }),
  clearSupabaseConfig: () =>
    requestJson<{
      configured: boolean;
      connected: boolean;
      state: 'disabled' | 'connecting' | 'connected' | 'error';
      schoolId: string;
      url: string;
      email: string;
    }>('/api/supabase/config', { method: 'DELETE' }),
};

export function resolveAdminMediaUrl(url?: string): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  if (url.startsWith('/branding/')) {
    return `.${url}`;
  }
  return url;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

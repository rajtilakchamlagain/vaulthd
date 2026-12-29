import type {
  CreateOrderResponse,
  DownloadTask,
  GalleryItem,
  GalleryStats,
  InspectResult,
  PricingResponse,
  QualityPreset,
} from '../types';

export interface HealthResponse {
  status: string;
  service: string;
  ffmpeg_available: boolean;
  yt_dlp_ready: boolean;
  payments_enabled?: boolean;
  razorpay_configured?: boolean;
  admin_bypass_configured?: boolean;
}

export interface DownloadPayload {
  url: string;
  title?: string;
  channel?: string;
  thumbnail?: string;
  duration?: number | null;
  video_id?: string;
  quality: QualityPreset;
  playlist_id?: string;
  playlist_title?: string;
}

const API_BASE = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (!path) return path;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

function hydrateGalleryItem(item: GalleryItem): GalleryItem {
  return {
    ...item,
    media_url: apiUrl(item.media_url),
    download_url: apiUrl(item.download_url),
  };
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(url), {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === 'string') detail = body.detail;
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health(): Promise<HealthResponse> {
    return requestJson<HealthResponse>('/api/health');
  },

  getPricing(): Promise<PricingResponse> {
    return requestJson<PricingResponse>('/api/pricing');
  },

  verifyAdminKey(key: string): Promise<{ verified: boolean; message: string }> {
    return requestJson('/api/admin/verify', {
      method: 'POST',
      body: JSON.stringify({ key }),
    });
  },

  createPaymentOrder(
    items: DownloadPayload[],
    batchName?: string,
    adminKey?: string
  ): Promise<CreateOrderResponse> {
    return requestJson<CreateOrderResponse>('/api/payments/create-order', {
      method: 'POST',
      headers: adminKey ? { 'X-Admin-Key': adminKey } : undefined,
      body: JSON.stringify({ items, batch_name: batchName }),
    });
  },

  verifyPayment(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }): Promise<{
    verified: boolean;
    order_id: string;
    payment_id: string;
    batch_id?: string | null;
    count: number;
    tasks: DownloadTask[];
  }> {
    return requestJson('/api/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  inspect(url: string): Promise<InspectResult> {
    return requestJson<InspectResult>('/api/inspect', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  enqueueDownload(payload: DownloadPayload, adminKey?: string): Promise<DownloadTask> {
    return requestJson<DownloadTask>('/api/downloads', {
      method: 'POST',
      headers: adminKey ? { 'X-Admin-Key': adminKey } : undefined,
      body: JSON.stringify(payload),
    });
  },

  enqueueBatch(
    items: DownloadPayload[],
    batchName?: string,
    adminKey?: string
  ): Promise<{
    batch_id: string;
    count: number;
    tasks: DownloadTask[];
  }> {
    return requestJson('/api/downloads/batch', {
      method: 'POST',
      headers: adminKey ? { 'X-Admin-Key': adminKey } : undefined,
      body: JSON.stringify({ items, batch_name: batchName }),
    });
  },

  listDownloads(): Promise<{ tasks: DownloadTask[] }> {
    return requestJson('/api/downloads');
  },

  cancelDownload(taskId: string): Promise<DownloadTask> {
    return requestJson(`/api/downloads/${taskId}/cancel`, { method: 'POST' });
  },

  clearFinishedDownloads(): Promise<{ removed: number }> {
    return requestJson('/api/downloads/finished', { method: 'DELETE' });
  },

  async listGallery(params?: {
    media_type?: string;
    playlist_id?: string;
    favorite_only?: boolean;
    min_height?: number;
    search?: string;
    sort_by?: string;
  }): Promise<{ items: GalleryItem[]; stats: GalleryStats }> {
    const qs = new URLSearchParams();
    if (params?.media_type) qs.set('media_type', params.media_type);
    if (params?.playlist_id) qs.set('playlist_id', params.playlist_id);
    if (params?.favorite_only) qs.set('favorite_only', 'true');
    if (params?.min_height) qs.set('min_height', String(params.min_height));
    if (params?.search) qs.set('search', params.search);
    if (params?.sort_by) qs.set('sort_by', params.sort_by);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const data = await requestJson<{ items: GalleryItem[]; stats: GalleryStats }>(`/api/gallery${suffix}`);
    return { ...data, items: data.items.map(hydrateGalleryItem) };
  },

  async updateGalleryItem(
    id: string,
    updates: { is_favorite?: boolean; title?: string }
  ): Promise<GalleryItem> {
    const item = await requestJson<GalleryItem>(`/api/gallery/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return hydrateGalleryItem(item);
  },

  deleteGalleryItem(id: string): Promise<{ deleted: boolean; id: string }> {
    return requestJson(`/api/gallery/${id}`, { method: 'DELETE' });
  },

  async exportZip(itemIds: string[], archiveName = 'vaulthd-playlist'): Promise<void> {
    const res = await fetch(apiUrl('/api/gallery/export-zip'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_ids: itemIds, archive_name: archiveName }),
    });
    if (!res.ok) {
      throw new Error('Could not generate ZIP archive.');
    }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `${archiveName}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  },

  subscribeEvents(handlers: {
    onSnapshot: (tasks: DownloadTask[]) => void;
    onTaskUpdate: (task: DownloadTask) => void;
    onGalleryUpdated: (item: GalleryItem) => void;
    onTasksCleared: () => void;
  }): () => void {
    const source = new EventSource(apiUrl('/api/downloads/events'));

    source.addEventListener('snapshot', (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data);
        if (Array.isArray(data.tasks)) handlers.onSnapshot(data.tasks);
      } catch {
        // ignore parse errors
      }
    });

    source.addEventListener('task_update', (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data);
        handlers.onTaskUpdate(data);
      } catch {
        // ignore parse errors
      }
    });

    source.addEventListener('gallery_updated', (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data);
        handlers.onGalleryUpdated(hydrateGalleryItem(data));
      } catch {
        // ignore parse errors
      }
    });

    source.addEventListener('tasks_cleared', () => {
      handlers.onTasksCleared();
    });

    return () => {
      source.close();
    };
  },
};

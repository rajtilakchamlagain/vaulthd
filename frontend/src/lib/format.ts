import type { QualityPreset } from '../types';

export function formatDuration(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatSpeed(bps?: number | null): string {
  if (!bps || bps <= 0) return '';
  return `${formatBytes(bps)}/s`;
}

export function formatEta(seconds?: number | null): string {
  if (seconds == null || seconds <= 0) return '';
  if (seconds < 60) return `${Math.ceil(seconds)}s left`;
  const m = Math.floor(seconds / 60);
  const s = Math.ceil(seconds % 60);
  return `${m}m ${s}s left`;
}

export function formatCompactNumber(num?: number | null): string {
  if (num == null) return '';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(num);
}

export function formatUploadDate(yyyymmdd?: string | null): string {
  if (!yyyymmdd || yyyymmdd.length !== 8) return '';
  const y = yyyymmdd.slice(0, 4);
  const m = yyyymmdd.slice(4, 6);
  const d = yyyymmdd.slice(6, 8);
  const dt = new Date(`${y}-${m}-${d}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function detectUrlType(url: string): 'video' | 'playlist' | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isYt =
      host.includes('youtube.com') || host.includes('youtu.be') || host.includes('youtube-nocookie.com');
    if (!isYt) return null;
    if (parsed.searchParams.has('list') || parsed.pathname.startsWith('/playlist')) {
      return 'playlist';
    }
    return 'video';
  } catch {
    return null;
  }
}

export const QUALITY_PRESET_OPTIONS: {
  value: QualityPreset;
  label: string;
  shortLabel: string;
  hint: string;
}[] = [
  { value: 'max', label: 'MAX Quality', shortLabel: 'MAX', hint: 'Best 8K / 4K / HDR available' },
  { value: '2160', label: '4K Ultra HD', shortLabel: '4K', hint: '2160p crisp cinema MP4' },
  { value: '1440', label: '2K Quad HD', shortLabel: '2K', hint: '1440p sharp balanced size' },
  { value: '1080p60', label: 'Full HD 60fps', shortLabel: '1080p60', hint: 'Silky smooth high framerate' },
  { value: '1080', label: 'Full HD 1080p', shortLabel: '1080p', hint: 'Standard HD MP4' },
  { value: '720', label: 'HD 720p', shortLabel: '720p', hint: 'Fast download, compact' },
  { value: 'audio_mp3', label: 'MP3 Audio', shortLabel: 'MP3', hint: '320kbps studio audio' },
  { value: 'audio_m4a', label: 'M4A Audio', shortLabel: 'M4A', hint: 'Original AAC audio stream' },
];

export function isUhdQuality(height?: number | null): boolean {
  return (height ?? 0) >= 1440;
}

export function triggerBrowserDownload(url: string, filename?: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  if (filename) anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

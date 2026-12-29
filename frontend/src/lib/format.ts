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

export const QUALITY_DISCLAIMER =
  "You always receive up to the maximum resolution uploaded on YouTube for that video. If a video's highest available quality is 1080p and you select 4K, you will still receive only the 1080p version — selecting a higher tier does not upscale the video.";

export const QUALITY_PRESET_OPTIONS: {
  value: QualityPreset;
  label: string;
  shortLabel: string;
  hint: string;
  pricePaise: number;
  priceLabel: string;
  isFree: boolean;
}[] = [
  { value: 'max', label: 'MAX 4K+ Best Available', shortLabel: 'MAX 4K', hint: 'Best 8K / 4K / HDR available', pricePaise: 490, priceLabel: '₹4.90', isFree: false },
  { value: '2160', label: '4K Ultra HD (2160p)', shortLabel: '4K', hint: '2160p crisp cinema MP4', pricePaise: 490, priceLabel: '₹4.90', isFree: false },
  { value: '1440', label: '2K Quad HD (1440p)', shortLabel: '2K', hint: '1440p sharp balanced size', pricePaise: 390, priceLabel: '₹3.90', isFree: false },
  { value: '1080p60', label: 'Full HD / UHD 60fps', shortLabel: '1080p60', hint: 'Silky smooth high framerate', pricePaise: 290, priceLabel: '₹2.90', isFree: false },
  { value: '1080', label: 'Full HD / UHD (1080p)', shortLabel: '1080p', hint: 'Standard Full HD MP4', pricePaise: 290, priceLabel: '₹2.90', isFree: false },
  { value: '720', label: 'HD (720p)', shortLabel: '720p', hint: 'Crisp HD download', pricePaise: 190, priceLabel: '₹1.90', isFree: false },
  { value: '480', label: 'SD (480p)', shortLabel: '480p', hint: 'Standard definition', pricePaise: 100, priceLabel: '₹1', isFree: false },
  { value: '360', label: '360p Standard', shortLabel: '360p', hint: 'Free mobile tier (closest to 340p)', pricePaise: 0, priceLabel: 'FREE', isFree: true },
  { value: '144', label: '144p Data Saver', shortLabel: '144p', hint: 'Ultra-lightweight free video', pricePaise: 0, priceLabel: 'FREE', isFree: true },
  { value: 'audio_mp3', label: 'MAX Audio (MP3 320k)', shortLabel: 'MAX MP3', hint: 'Studio 320kbps MP3 audio', pricePaise: 290, priceLabel: '₹2.90', isFree: false },
  { value: 'audio_m4a', label: 'Audio Only (M4A)', shortLabel: 'Audio', hint: 'Free standard AAC audio', pricePaise: 0, priceLabel: 'FREE', isFree: true },
];

export function getPresetMeta(preset: QualityPreset) {
  return (
    QUALITY_PRESET_OPTIONS.find((q) => q.value === preset) || QUALITY_PRESET_OPTIONS[0]
  );
}

export function formatInrFromPaise(paise: number): string {
  if (paise <= 0) return 'FREE';
  const rupees = paise / 100;
  if (paise % 100 === 0) return `₹${Math.round(rupees)}`;
  return `₹${rupees.toFixed(2)}`;
}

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

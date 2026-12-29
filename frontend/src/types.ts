export type QualityPreset =
  | 'max'
  | '2160'
  | '1440'
  | '1080p60'
  | '1080'
  | '720'
  | '480'
  | '360'
  | '144'
  | 'audio_mp3'
  | 'audio_m4a';

export interface FormatOption {
  id: string;
  preset?: QualityPreset | null;
  label: string;
  sublabel: string;
  kind: 'video' | 'audio';
  ext: string;
  height?: number | null;
  width?: number | null;
  fps?: number | null;
  vcodec?: string | null;
  acodec?: string | null;
  hdr: boolean;
  filesize_bytes?: number | null;
  is_best: boolean;
  badge?: string | null;
  price_paise?: number;
  price_label?: string;
  is_free?: boolean;
  exceeds_source?: boolean;
}

export interface PricingTier {
  preset: QualityPreset;
  label: string;
  short_label: string;
  price_paise: number;
  price_label: string;
  is_free: boolean;
  note: string;
}

export interface PricingResponse {
  currency: string;
  payments_enabled: boolean;
  razorpay_configured: boolean;
  disclaimer: string;
  tiers: PricingTier[];
}

export interface CreateOrderResponse {
  payment_required: boolean;
  reason?: string | null;
  order_id?: string;
  key_id?: string;
  amount_paise: number;
  amount_label: string;
  currency: string;
  disclaimer: string;
}

export interface VideoMetadata {
  type: 'video';
  id: string;
  url: string;
  title: string;
  channel: string;
  channel_url?: string | null;
  duration?: number | null;
  view_count?: number | null;
  upload_date?: string | null;
  description?: string | null;
  thumbnail: string;
  max_height?: number | null;
  max_fps?: number | null;
  has_hdr: boolean;
  formats: FormatOption[];
}

export interface PlaylistItem {
  index: number;
  id: string;
  url: string;
  title: string;
  channel?: string | null;
  duration?: number | null;
  thumbnail: string;
  is_focused: boolean;
}

export interface PlaylistMetadata {
  type: 'playlist';
  id: string;
  url: string;
  title: string;
  channel: string;
  description?: string | null;
  thumbnail: string;
  item_count: number;
  total_duration: number;
  items: PlaylistItem[];
  focused_video_id?: string | null;
}

export type InspectResult = VideoMetadata | PlaylistMetadata;

export type DownloadStatus =
  | 'queued'
  | 'fetching'
  | 'downloading'
  | 'merging'
  | 'completed'
  | 'error'
  | 'cancelled';

export interface DownloadTask {
  task_id: string;
  video_id?: string | null;
  url: string;
  title: string;
  channel: string;
  thumbnail: string;
  quality: QualityPreset;
  quality_label: string;
  playlist_id?: string | null;
  playlist_title?: string | null;
  batch_id?: string | null;
  status: DownloadStatus;
  progress: number;
  speed_bps?: number | null;
  eta_seconds?: number | null;
  downloaded_bytes?: number | null;
  total_bytes?: number | null;
  stage_label: string;
  error_message?: string | null;
  gallery_item_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GalleryItem {
  id: string;
  video_id?: string | null;
  source_url: string;
  title: string;
  channel: string;
  thumbnail: string;
  media_type: 'video' | 'audio';
  ext: string;
  filename: string;
  filesize_bytes: number;
  duration?: number | null;
  width?: number | null;
  height?: number | null;
  fps?: number | null;
  vcodec?: string | null;
  acodec?: string | null;
  hdr: boolean;
  quality_label: string;
  playlist_id?: string | null;
  playlist_title?: string | null;
  is_favorite: boolean;
  created_at: string;
  media_url: string;
  download_url: string;
}

export interface GalleryStats {
  total_items: number;
  video_count: number;
  audio_count: number;
  uhd_count: number;
  favorite_count: number;
  playlist_count: number;
  total_bytes: number;
  total_duration_seconds: number;
  resolution_breakdown: Record<string, number>;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export type ActiveTab = 'discover' | 'gallery';

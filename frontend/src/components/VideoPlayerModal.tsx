import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Copy,
  Download,
  ExternalLink,
  Heart,
  Music,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { formatBytes, formatDuration, triggerBrowserDownload } from '../lib/format';
import type { GalleryItem } from '../types';

interface VideoPlayerModalProps {
  item: GalleryItem | null;
  onClose: () => void;
  onToggleFavorite: (item: GalleryItem) => void;
  onDelete: (item: GalleryItem) => void;
  onNotify: (title: string, description?: string) => void;
}

export function VideoPlayerModal({
  item,
  onClose,
  onToggleFavorite,
  onDelete,
  onNotify,
}: VideoPlayerModalProps) {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [item, onClose]);

  const handleShareOrSave = async () => {
    if (!item) return;
    if (navigator.share) {
      // Try real file sharing first for one-tap "Save Video → Photos/Gallery" on phones
      if (item.filesize_bytes <= 50 * 1024 * 1024 && typeof navigator.canShare === 'function') {
        try {
          onNotify('Preparing file to share…');
          const res = await fetch(item.download_url);
          const blob = await res.blob();
          const mime =
            blob.type || (item.media_type === 'audio' ? 'audio/mpeg' : 'video/mp4');
          const file = new File([blob], item.filename, { type: mime });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ title: item.title, files: [file] });
            return;
          }
        } catch {
          // Fall through to URL share or normal browser download
        }
      }
      try {
        await navigator.share({
          title: item.title,
          text: `${item.title} (${item.quality_label})`,
          url: window.location.origin + item.download_url,
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    triggerBrowserDownload(item.download_url, item.filename);
    onNotify('Saving to device', 'Check your Downloads or Photos/Gallery folder.');
  };

  const handleCopySource = async () => {
    if (!item) return;
    try {
      await navigator.clipboard.writeText(item.source_url);
      onNotify('Source link copied');
    } catch {
      onNotify('Unable to copy link');
    }
  };

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 28 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom relative max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-t-3xl border border-white/15 bg-zinc-950 text-white shadow-2xl sm:rounded-3xl"
          >
            {/* Mobile grab handle */}
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
            {/* Top close bar */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 rounded-md bg-gradient-to-r from-brand-500 to-gold-500 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                  {item.quality_label}
                </span>
                <p className="truncate font-display text-sm font-bold">{item.title}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-zinc-300 transition hover:bg-white/20 hover:text-white"
                aria-label="Close player"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Media Player */}
            <div className="bg-black">
              {item.media_type === 'video' ? (
                <video
                  key={item.id}
                  src={item.media_url}
                  poster={item.thumbnail}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[62vh] w-full object-contain"
                />
              ) : (
                <div className="relative flex flex-col items-center justify-center gap-5 px-6 py-12">
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    className="h-44 w-44 rounded-2xl object-cover shadow-2xl ring-1 ring-white/15"
                  />
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                    <Music className="h-4 w-4" />
                    <span>Studio Audio Playback · {item.ext.toUpperCase()}</span>
                  </div>
                  <audio
                    key={item.id}
                    src={item.media_url}
                    controls
                    autoPlay
                    className="w-full max-w-lg"
                  />
                </div>
              )}
            </div>

            {/* Metadata + Action Bar */}
            <div className="flex flex-col gap-4 border-t border-white/10 bg-zinc-950 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-400">
                  {item.channel}
                  {item.playlist_title ? ` · Album: ${item.playlist_title}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px] text-zinc-300">
                  <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">
                    {item.ext.toUpperCase()}
                  </span>
                  <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">
                    {formatBytes(item.filesize_bytes)}
                  </span>
                  {item.duration != null && (
                    <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">
                      {formatDuration(item.duration)}
                    </span>
                  )}
                  {item.width && item.height && (
                    <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">
                      {item.width}×{item.height}
                    </span>
                  )}
                  {item.fps && (
                    <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">{item.fps}fps</span>
                  )}
                  {item.vcodec && (
                    <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">{item.vcodec}</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(item)}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                    item.is_favorite
                      ? 'border-rose-500 bg-rose-500 text-white'
                      : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                  title="Favorite"
                >
                  <Heart className={`h-4 w-4 ${item.is_favorite ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleCopySource}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-zinc-300 transition hover:bg-white/10"
                  title="Copy YouTube link"
                >
                  <Copy className="h-4 w-4" />
                </button>
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-zinc-300 transition hover:bg-white/10"
                  title="Open on YouTube"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 transition hover:bg-rose-500 hover:text-white"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleShareOrSave}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white transition active:scale-95 hover:bg-white/20 sm:h-9 sm:flex-none"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Save to Photos
                </button>
                <button
                  type="button"
                  onClick={() => triggerBrowserDownload(item.download_url, item.filename)}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-500 to-gold-500 px-4 text-xs font-bold text-white shadow-lg shadow-brand-500/30 transition active:scale-95 hover:brightness-110 sm:h-9 sm:flex-none"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save File
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  Check,
  CheckSquare,
  ChevronDown,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  Heart,
  Music,
  Play,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatBytes, formatDuration, triggerBrowserDownload } from '../lib/format';
import type { GalleryItem, GalleryStats } from '../types';

interface GalleryViewProps {
  items: GalleryItem[];
  stats: GalleryStats;
  onPlay: (item: GalleryItem) => void;
  onToggleFavorite: (item: GalleryItem) => void;
  onDelete: (item: GalleryItem) => void;
  onBulkZip: (ids: string[], archiveName?: string) => Promise<void>;
  onBulkDelete: (ids: string[]) => Promise<void>;
  onJumpToDownloader: () => void;
  active?: boolean;
}

type GalleryFilter = 'all' | 'video' | 'uhd' | 'audio' | 'favorites';

export function GalleryView({
  items,
  stats,
  onPlay,
  onToggleFavorite,
  onDelete,
  onBulkZip,
  onBulkDelete,
  onJumpToDownloader,
  active = true,
}: GalleryViewProps) {
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [playlistFilter, setPlaylistFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'quality' | 'size' | 'title'>('newest');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [zipping, setZipping] = useState(false);

  const playlists = useMemo(() => {
    const map = new Map<string, { id: string; title: string; count: number }>();
    items.forEach((item) => {
      if (item.playlist_id) {
        const existing = map.get(item.playlist_id);
        if (existing) existing.count += 1;
        else
          map.set(item.playlist_id, {
            id: item.playlist_id,
            title: item.playlist_title || 'Playlist',
            count: 1,
          });
      }
    });
    return Array.from(map.values());
  }, [items]);

  const filteredItems = useMemo(() => {
    let list = [...items];
    if (filter === 'video') list = list.filter((i) => i.media_type === 'video');
    else if (filter === 'audio') list = list.filter((i) => i.media_type === 'audio');
    else if (filter === 'uhd') list = list.filter((i) => (i.height || 0) >= 1440);
    else if (filter === 'favorites') list = list.filter((i) => i.is_favorite);

    if (playlistFilter !== 'all') {
      list = list.filter((i) => i.playlist_id === playlistFilter);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.channel.toLowerCase().includes(q) ||
          (i.playlist_title || '').toLowerCase().includes(q) ||
          i.quality_label.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'size') list.sort((a, b) => b.filesize_bytes - a.filesize_bytes);
    else if (sortBy === 'quality')
      list.sort(
        (a, b) =>
          (b.height || 0) - (a.height || 0) ||
          (b.fps || 0) - (a.fps || 0) ||
          b.created_at.localeCompare(a.created_at)
      );
    else if (sortBy === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
    else list.sort((a, b) => b.created_at.localeCompare(a.created_at));

    return list;
  }, [items, filter, playlistFilter, search, sortBy]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleZip = async () => {
    if (selectedIds.size === 0) return;
    setZipping(true);
    try {
      const activePlaylist = playlists.find((p) => p.id === playlistFilter);
      await onBulkZip(
        Array.from(selectedIds),
        activePlaylist ? activePlaylist.title : 'vaulthd-gallery'
      );
    } finally {
      setZipping(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    await onBulkDelete(Array.from(selectedIds));
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 sm:pt-10 md:pb-24 lg:px-8">
      {/* Header + Stats */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/25 bg-brand-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
            <Sparkles className="h-3.5 w-3.5" />
            HD Media Gallery
          </div>
          <h1 className="mt-2.5 font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
            Your Vault Collection
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Stream your saved HD videos instantly, organize playlists, or export any batch as a
            single ZIP archive.
          </p>
        </div>

        {/* Stat pills */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { label: 'Total Saved', value: String(stats.total_items), icon: Film },
            { label: '2K / 4K+ HD', value: String(stats.uhd_count), icon: Sparkles },
            { label: 'Playlists', value: String(stats.playlist_count), icon: FolderOpen },
            { label: 'Vault Size', value: formatBytes(stats.total_bytes), icon: HardDrive },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="surface-card rounded-2xl px-3.5 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                  <Icon className="h-3.5 w-3.5 text-brand-500" />
                  <span>{stat.label}</span>
                </div>
                <p className="mt-0.5 font-display text-lg font-bold text-zinc-900 dark:text-white">
                  {stat.value}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="mt-7 flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white/75 p-3 backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/60 lg:flex-row lg:items-center lg:justify-between">
        {/* Filter chips (swipeable row on phone) */}
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {[
            { id: 'all' as const, label: `All (${stats.total_items})` },
            { id: 'video' as const, label: `Videos (${stats.video_count})` },
            { id: 'uhd' as const, label: `2K/4K+ (${stats.uhd_count})` },
            { id: 'audio' as const, label: `Audio (${stats.audio_count})` },
            { id: 'favorites' as const, label: `Favorites (${stats.favorite_count})` },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                filter === chip.id
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-white/10'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search gallery…"
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-8 pr-3 text-base focus:border-brand-500 focus:outline-none dark:border-white/10 dark:bg-zinc-800/80 sm:h-9 sm:text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <div className="relative flex items-center">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort gallery items"
                className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-zinc-200 bg-zinc-50 pl-3 pr-8 text-xs font-semibold focus:border-brand-500 focus:outline-none dark:border-white/10 dark:bg-zinc-800/80 sm:h-9 sm:w-auto"
              >
                <option value="newest">Newest</option>
                <option value="quality">Highest Quality</option>
                <option value="size">Largest File</option>
                <option value="title">Title A–Z</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectMode((v) => !v);
                setSelectedIds(new Set());
              }}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-95 sm:h-9 ${
                selectMode
                  ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-white/10 dark:bg-zinc-800/80 dark:text-zinc-200'
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>{selectMode ? 'Done' : 'Select'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Playlist Albums Strip */}
      {playlists.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-zinc-500">Albums:</span>
          <button
            type="button"
            onClick={() => setPlaylistFilter('all')}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              playlistFilter === 'all'
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : 'border-zinc-200 text-zinc-600 hover:border-zinc-300 dark:border-white/10 dark:text-zinc-400'
            }`}
          >
            All Items
          </button>
          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => setPlaylistFilter(pl.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                playlistFilter === pl.id
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'border-zinc-200 text-zinc-600 hover:border-zinc-300 dark:border-white/10 dark:text-zinc-400'
              }`}
            >
              <FolderOpen className="h-3 w-3" />
              <span className="max-w-[180px] truncate">{pl.title}</span>
              <span className="font-mono text-[10px] opacity-70">{pl.count}</span>
            </button>
          ))}
        </div>
      )}

      {/* Gallery Grid or Empty State */}
      {filteredItems.length === 0 ? (
        <div className="surface-card mt-8 flex flex-col items-center justify-center rounded-3xl px-6 py-20 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/20 to-gold-500/20 text-brand-500">
            <Film className="h-8 w-8" />
          </div>
          <h3 className="mt-5 font-display text-xl font-bold text-zinc-900 dark:text-white">
            {items.length === 0 ? 'Your gallery is waiting' : 'No matching items'}
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            {items.length === 0
              ? 'Paste any YouTube video or playlist URL in the Downloader to save crystal-clear HD videos right here.'
              : 'Try adjusting your search or filter chips to view more saved media.'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={onJumpToDownloader}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-gold-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-500/25 transition hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              <span>Download Your First Video</span>
            </button>
          )}
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filteredItems.map((item) => {
              const isSelected = selectedIds.has(item.id);
              const isUhd = (item.height || 0) >= 1440;
              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.25 }}
                  className={`surface-card group flex flex-col overflow-hidden rounded-2xl transition-all hover:-translate-y-0.5 hover:border-zinc-300 dark:hover:border-white/20 ${
                    isSelected ? 'ring-2 ring-brand-500' : ''
                  }`}
                >
                  {/* Thumbnail area */}
                  <div
                    className="relative aspect-video cursor-pointer overflow-hidden bg-zinc-900"
                    onClick={() => (selectMode ? toggleSelect(item.id) : onPlay(item))}
                  >
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/25 opacity-90 transition-opacity group-hover:opacity-100" />

                    {/* Play hover button */}
                    {!selectMode && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-white/95 text-zinc-900 opacity-0 shadow-2xl transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
                          {item.media_type === 'audio' ? (
                            <Music className="h-5 w-5 text-brand-500" />
                          ) : (
                            <Play className="ml-0.5 h-5 w-5 fill-current" />
                          )}
                        </div>
                      </div>
                    )}

                    {/* Top badges */}
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      {selectMode && (
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-lg border transition ${
                            isSelected
                              ? 'border-brand-500 bg-brand-500 text-white'
                              : 'border-white/40 bg-black/50 text-transparent backdrop-blur-sm'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide shadow ${
                          item.media_type === 'audio'
                            ? 'bg-amber-500 text-zinc-950'
                            : isUhd
                            ? 'bg-gradient-to-r from-brand-500 to-gold-500 text-white'
                            : 'bg-black/75 text-white backdrop-blur-sm'
                        }`}
                      >
                        {item.quality_label}
                      </span>
                    </div>

                    {/* Favorite button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item);
                      }}
                      className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition ${
                        item.is_favorite
                          ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/40'
                          : 'bg-black/45 text-white/80 hover:bg-black/70 hover:text-white'
                      }`}
                      aria-label={item.is_favorite ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <Heart className={`h-3.5 w-3.5 ${item.is_favorite ? 'fill-current' : ''}`} />
                    </button>

                    {/* Duration */}
                    {item.duration != null && (
                      <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                        {formatDuration(item.duration)}
                      </span>
                    )}
                  </div>

                  {/* Card body */}
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3
                        onClick={() => onPlay(item)}
                        className="line-clamp-2 cursor-pointer font-display text-sm font-bold leading-snug text-zinc-900 transition hover:text-brand-500 dark:text-zinc-100"
                      >
                        {item.title}
                      </h3>
                      <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {item.channel}
                        {item.playlist_title ? ` · ${item.playlist_title}` : ''}
                      </p>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between border-t border-zinc-200/70 pt-3 dark:border-white/[0.06]">
                      <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                        <span className="uppercase">{item.ext}</span>
                        <span>·</span>
                        <span>{formatBytes(item.filesize_bytes)}</span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => triggerBrowserDownload(item.download_url, item.filename)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-brand-500/10 hover:text-brand-500"
                          title="Save file to device"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-rose-500/10 hover:text-rose-500"
                          title="Delete from gallery"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Multi-select action bar (lifted above mobile bottom dock) */}
      <AnimatePresence>
        {active && selectMode && selectedIds.size > 0 && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[4.9rem] z-40 flex justify-center px-3 md:bottom-5 md:px-4">
            <motion.div
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 36 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="pointer-events-auto w-full max-w-xl"
            >
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand-500/40 bg-zinc-950/95 px-4 py-3 text-white shadow-2xl shadow-black/50 backdrop-blur-xl">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-brand-500 px-2 font-mono text-xs font-bold">
                    {selectedIds.size}
                  </span>
                  <span className="text-xs font-semibold text-white sm:text-sm">selected</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set(filteredItems.map((i) => i.id)))}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                  <button
                    type="button"
                    disabled={zipping}
                    onClick={handleZip}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-500 to-gold-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-brand-500/30 transition hover:brightness-110 disabled:opacity-60"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {zipping ? 'Packing…' : 'Export ZIP'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}

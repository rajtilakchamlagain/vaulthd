import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  ChevronDown,
  Clock,
  Download,
  Layers,
  ListChecks,
  Search,
  ShieldCheck,
  Shuffle,
  Square,
  User,
} from 'lucide-react';
import {
  formatDuration,
  formatInrFromPaise,
  getPresetMeta,
  QUALITY_DISCLAIMER,
  QUALITY_PRESET_OPTIONS,
} from '../lib/format';
import type { PlaylistItem, PlaylistMetadata, QualityPreset } from '../types';

interface PlaylistStudioProps {
  playlist: PlaylistMetadata;
  defaultQuality: QualityPreset;
  onDownloadSelected: (
    items: { item: PlaylistItem; quality: QualityPreset }[],
    playlist: PlaylistMetadata
  ) => void;
  isEnqueuing: boolean;
  active?: boolean;
  isOwner: boolean;
}

export function PlaylistStudio({
  playlist,
  defaultQuality,
  onDownloadSelected,
  isEnqueuing,
  active = true,
  isOwner,
}: PlaylistStudioProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    if (playlist.focused_video_id) {
      const hasFocused = playlist.items.some((i) => i.id === playlist.focused_video_id);
      if (hasFocused) return new Set([playlist.focused_video_id]);
    }
    return new Set(playlist.items.map((i) => i.id));
  });
  const [globalQuality, setGlobalQuality] = useState<QualityPreset>(defaultQuality);
  const [overrides, setOverrides] = useState<Record<string, QualityPreset>>({});
  const [filterText, setFilterText] = useState('');
  const [rangeInput, setRangeInput] = useState('');

  const filteredItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return playlist.items;
    return playlist.items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        (i.channel || '').toLowerCase().includes(q) ||
        String(i.index).includes(q)
    );
  }, [playlist.items, filterText]);

  const selectedItems = useMemo(
    () => playlist.items.filter((i) => selectedIds.has(i.id)),
    [playlist.items, selectedIds]
  );

  const selectedDuration = useMemo(
    () => selectedItems.reduce((acc, i) => acc + (i.duration || 0), 0),
    [selectedItems]
  );

  const selectedTotalPaise = useMemo(
    () =>
      selectedItems.reduce(
        (acc, i) => acc + getPresetMeta(overrides[i.id] || globalQuality).pricePaise,
        0
      ),
    [selectedItems, overrides, globalQuality]
  );
  const needsPayment = !isOwner && selectedTotalPaise > 0;
  const totalPriceLabel = isOwner ? 'OWNER FREE' : formatInrFromPaise(selectedTotalPaise);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredItems.forEach((i) => next.add(i.id));
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const invertSelection = () => {
    setSelectedIds((prev) => {
      const next = new Set<string>();
      playlist.items.forEach((i) => {
        if (!prev.has(i.id)) next.add(i.id);
      });
      return next;
    });
  };

  const applyRangeSelection = () => {
    // Supports syntax like "1-5, 8, 10-12"
    const next = new Set<string>();
    const parts = rangeInput.split(',');
    for (const raw of parts) {
      const token = raw.trim();
      if (!token) continue;
      if (token.includes('-')) {
        const [startStr, endStr] = token.split('-').map((s) => s.trim());
        const start = Number(startStr);
        const end = Number(endStr);
        if (Number.isFinite(start) && Number.isFinite(end)) {
          const lo = Math.min(start, end);
          const hi = Math.max(start, end);
          playlist.items.forEach((item) => {
            if (item.index >= lo && item.index <= hi) next.add(item.id);
          });
        }
      } else {
        const num = Number(token);
        if (Number.isFinite(num)) {
          const found = playlist.items.find((i) => i.index === num);
          if (found) next.add(found.id);
        }
      }
    }
    if (next.size > 0) setSelectedIds(next);
  };

  const triggerBatch = () => {
    if (selectedItems.length === 0) return;
    const payload = selectedItems.map((item) => ({
      item,
      quality: overrides[item.id] || globalQuality,
    }));
    onDownloadSelected(payload, playlist);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8"
    >
      <div className="surface-card overflow-hidden rounded-3xl">
        {/* Playlist Header */}
        <div className="relative overflow-hidden border-b border-zinc-200/80 p-5 dark:border-white/10 sm:p-7">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-2xl bg-zinc-900 sm:w-52">
              <img
                src={playlist.thumbnail}
                alt={playlist.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
              <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-lg bg-black/75 px-2 py-1 font-mono text-[11px] font-bold text-white backdrop-blur-sm">
                <Layers className="h-3.5 w-3.5 text-amber-400" />
                <span>{playlist.item_count} videos</span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                <ListChecks className="h-3.5 w-3.5" />
                Selective Playlist Studio
              </div>
              <h2 className="mt-2 font-display text-xl font-bold leading-snug text-zinc-900 dark:text-white sm:text-2xl">
                {playlist.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                  <User className="h-3.5 w-3.5 text-brand-500" />
                  {playlist.channel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  Total {formatDuration(playlist.total_duration)}
                </span>
                <span className="font-mono text-brand-600 dark:text-brand-400">
                  {selectedItems.length} of {playlist.item_count} selected
                </span>
              </div>
            </div>

            {/* Global Quality */}
            <div className="flex shrink-0 flex-col gap-1.5 sm:items-end">
              <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Playlist Quality
              </label>
              <div className="relative inline-flex w-fit items-center">
                <select
                  value={globalQuality}
                  onChange={(e) => setGlobalQuality(e.target.value as QualityPreset)}
                  className="h-10 cursor-pointer appearance-none rounded-xl border border-zinc-200 bg-zinc-50 pl-3.5 pr-9 text-xs font-semibold text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-white/10 dark:bg-zinc-800 dark:text-white"
                >
                  {QUALITY_PRESET_OPTIONS.map((q) => (
                    <option key={q.value} value={q.value}>
                      {q.label} ({isOwner ? 'FREE' : q.priceLabel})
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              </div>
            </div>
          </div>
        </div>

        {/* Source Quality Notice */}
        <div className="flex items-start gap-2.5 border-b border-amber-500/20 bg-amber-500/10 px-5 py-2.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-200 sm:px-7">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
          <p>{QUALITY_DISCLAIMER}</p>
        </div>

        {/* Selection Toolbar (clean 2-row layout on phones so nothing hides off-screen) */}
        <div className="flex flex-col gap-3 border-b border-zinc-200/80 bg-zinc-50/60 px-4 py-3 dark:border-white/10 dark:bg-white/[0.02] sm:px-7 sm:py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
              <button
                type="button"
                onClick={selectAllVisible}
                className="surface-card inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95 hover:border-brand-500/40 hover:text-brand-500 sm:rounded-lg sm:py-1.5"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>All</span>
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="surface-card inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95 hover:border-zinc-400/50 sm:rounded-lg sm:py-1.5"
              >
                <Square className="h-3.5 w-3.5" />
                <span>None</span>
              </button>
              <button
                type="button"
                onClick={invertSelection}
                className="surface-card inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95 hover:border-zinc-400/50 sm:rounded-lg sm:py-1.5"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Invert</span>
              </button>
            </div>

            {/* Range picker */}
            <div className="flex items-center gap-1 rounded-xl border border-zinc-200 bg-white pl-3 pr-1 dark:border-white/10 dark:bg-zinc-900 sm:rounded-lg sm:pl-2.5">
              <input
                type="text"
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyRangeSelection();
                }}
                placeholder="Range e.g. 1-5, 8"
                className="min-w-0 flex-1 bg-transparent py-2 text-xs focus:outline-none sm:w-32 sm:flex-none sm:py-1"
              />
              <button
                type="button"
                onClick={applyRangeSelection}
                className="rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-bold text-white transition active:scale-95 hover:bg-brand-500 dark:bg-white/10 dark:hover:bg-brand-500 sm:rounded-md sm:px-2.5 sm:py-1 sm:text-[10px]"
              >
                Pick
              </button>
            </div>
          </div>

          {/* Search filter */}
          <div className="relative flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter playlist videos…"
              className="w-full rounded-xl border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-brand-500 focus:outline-none dark:border-white/10 dark:bg-zinc-900"
            />
          </div>
        </div>

        {/* Video List */}
        <div className="max-h-[560px] divide-y divide-zinc-200/70 overflow-y-auto dark:divide-white/[0.06]">
          {filteredItems.length === 0 ? (
            <div className="py-16 text-center text-sm text-zinc-500">
              No playlist videos match "{filterText}".
            </div>
          ) : (
            filteredItems.map((item) => {
              const checked = selectedIds.has(item.id);
              const itemQuality = overrides[item.id] || globalQuality;
              return (
                <div
                  key={item.id}
                  onClick={() => toggleItem(item.id)}
                  className={`group flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors sm:gap-4 sm:px-7 ${
                    checked
                      ? 'bg-brand-500/[0.055] hover:bg-brand-500/[0.09]'
                      : 'hover:bg-zinc-100/70 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  {/* Checkbox */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleItem(item.id);
                    }}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      checked
                        ? 'border-brand-500 bg-brand-500 text-white shadow-sm shadow-brand-500/30'
                        : 'border-zinc-300 bg-white dark:border-white/20 dark:bg-zinc-800'
                    }`}
                    aria-label={`Select ${item.title}`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </button>

                  {/* Index */}
                  <span className="hidden w-6 shrink-0 text-center font-mono text-xs text-zinc-400 sm:block">
                    {String(item.index).padStart(2, '0')}
                  </span>

                  {/* Thumb */}
                  <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-800 sm:w-32">
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    {item.duration != null && (
                      <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                        {formatDuration(item.duration)}
                      </span>
                    )}
                  </div>

                  {/* Meta + mobile quality picker */}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-semibold leading-snug text-zinc-900 dark:text-zinc-100 sm:text-sm">
                      {item.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span className="truncate">{item.channel || playlist.channel}</span>
                      {item.is_focused && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-amber-600 dark:text-amber-300">
                          Linked
                        </span>
                      )}
                    </div>
                    {/* Mobile per-item quality pill */}
                    <div
                      className="mt-1.5 flex items-center gap-2 md:hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="relative flex items-center">
                        <select
                          value={itemQuality}
                          onChange={(e) =>
                            setOverrides((prev) => ({
                              ...prev,
                              [item.id]: e.target.value as QualityPreset,
                            }))
                          }
                          aria-label={`Quality for ${item.title}`}
                          className="h-7 cursor-pointer appearance-none rounded-lg border border-zinc-200 bg-white pl-2 pr-6 font-mono text-[10px] font-semibold text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          {QUALITY_PRESET_OPTIONS.map((q) => (
                            <option key={q.value} value={q.value}>
                              {q.shortLabel} · {isOwner ? 'FREE' : q.priceLabel}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-zinc-400" />
                      </div>
                    </div>
                  </div>

                  {/* Per-item quality override */}
                  <div
                    className="hidden shrink-0 items-center gap-2 md:flex"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="relative flex items-center">
                      <select
                        value={itemQuality}
                        onChange={(e) =>
                          setOverrides((prev) => ({
                            ...prev,
                            [item.id]: e.target.value as QualityPreset,
                          }))
                        }
                        aria-label={`Quality for ${item.title}`}
                        className="h-8 cursor-pointer appearance-none rounded-lg border border-zinc-200 bg-white pl-2.5 pr-7 font-mono text-[11px] font-semibold text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
                      >
                        {QUALITY_PRESET_OPTIONS.map((q) => (
                          <option key={q.value} value={q.value}>
                            {q.shortLabel} · {isOwner ? 'FREE' : q.priceLabel}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 text-zinc-400" />
                    </div>

                    <button
                      type="button"
                      onClick={() => onDownloadSelected([{ item, quality: itemQuality }], playlist)}
                      className="surface-card flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:border-brand-500/50 hover:text-brand-500"
                      title="Download only this video"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Sticky Floating Batch Download Bar (lifted cleanly above mobile bottom dock) */}
      <AnimatePresence>
        {active && selectedItems.length > 0 && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[4.9rem] z-40 flex justify-center px-3 md:bottom-5 md:px-4">
            <motion.div
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 36 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="pointer-events-auto w-full max-w-2xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-500/40 bg-zinc-950/95 px-4 py-3 text-white shadow-2xl shadow-black/50 backdrop-blur-xl sm:px-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-gold-500 font-mono text-sm font-bold shadow-lg shadow-brand-500/30">
                    {selectedItems.length}
                  </div>
                  <div>
                    <p className="text-sm font-bold leading-tight text-white">
                      {selectedItems.length === playlist.item_count
                        ? `All ${selectedItems.length} videos selected`
                        : `${selectedItems.length} video${selectedItems.length > 1 ? 's' : ''} selected`}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {formatDuration(selectedDuration)} runtime ·{' '}
                      <span
                        className={
                          isOwner || selectedTotalPaise <= 0
                            ? 'font-semibold text-emerald-400'
                            : 'font-semibold text-amber-400'
                        }
                      >
                        {totalPriceLabel}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={isEnqueuing}
                    onClick={triggerBatch}
                    className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60 sm:text-sm ${
                      needsPayment
                        ? 'bg-gradient-to-r from-brand-500 to-gold-500 shadow-brand-500/30'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/30'
                    }`}
                  >
                    {needsPayment ? (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        <span>Pay {totalPriceLabel} & Download</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <span>
                          {isOwner
                            ? `Owner Free (${selectedItems.length})`
                            : `Download ${
                                selectedItems.length === playlist.item_count ? 'All' : 'Selected'
                              } FREE`}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

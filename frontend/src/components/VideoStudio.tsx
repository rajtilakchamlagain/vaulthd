import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Film,
  Music,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import {
  formatBytes,
  formatCompactNumber,
  formatDuration,
  formatUploadDate,
  getPresetMeta,
  QUALITY_DISCLAIMER,
} from '../lib/format';
import type { FormatOption, QualityPreset, VideoMetadata } from '../types';

interface VideoStudioProps {
  video: VideoMetadata;
  defaultQuality: QualityPreset;
  onDownload: (preset: QualityPreset, video: VideoMetadata) => void;
  isEnqueuing: boolean;
  isOwner: boolean;
  autoSaveToDevice: boolean;
  onToggleAutoSave: (val: boolean) => void;
}

export function VideoStudio({
  video,
  defaultQuality,
  onDownload,
  isEnqueuing,
  isOwner,
  autoSaveToDevice,
  onToggleAutoSave,
}: VideoStudioProps) {
  const initialOption =
    video.formats.find((f) => f.preset === defaultQuality) || video.formats[0];
  const [selectedPreset, setSelectedPreset] = useState<QualityPreset>(
    (initialOption?.preset as QualityPreset) || 'max'
  );

  const selectedOption: FormatOption | undefined =
    video.formats.find((f) => f.preset === selectedPreset) || video.formats[0];
  const selectedMeta = getPresetMeta(selectedPreset);
  const selectedPaise = selectedOption?.price_paise ?? selectedMeta.pricePaise;
  const selectedPriceLabel = isOwner
    ? 'OWNER FREE'
    : selectedPaise <= 0
    ? 'FREE'
    : selectedOption?.price_label || selectedMeta.priceLabel;
  const isPaidOrder = !isOwner && selectedPaise > 0;

  const videoFormats = video.formats.filter((f) => f.kind === 'video');
  const audioFormats = video.formats.filter((f) => f.kind === 'audio');

  const sourceCapped =
    selectedOption?.kind === 'video' &&
    video.max_height != null &&
    ((selectedPreset === '2160' && video.max_height < 2160) ||
      (selectedPreset === 'max' && video.max_height < 2160) ||
      (selectedPreset === '1440' && video.max_height < 1440));

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="mx-auto max-w-6xl px-3 pb-24 sm:px-6 sm:pb-16 lg:px-8"
    >
      <div className="surface-card overflow-hidden rounded-2xl sm:rounded-3xl">
        {/* Top showcase */}
        <div className="grid gap-4 p-4 sm:gap-6 sm:p-7 lg:grid-cols-12">
          {/* Thumbnail */}
          <div className="lg:col-span-5">
            <div className="group relative aspect-video overflow-hidden rounded-2xl bg-zinc-900">
              <img
                src={video.thumbnail}
                alt={video.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

              {/* Resolution badges */}
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                {video.max_height && (
                  <span className="rounded-lg bg-gradient-to-r from-brand-500 to-gold-500 px-2.5 py-1 font-mono text-[11px] font-bold uppercase text-white shadow-lg">
                    {video.max_height >= 4320
                      ? '8K MAX'
                      : video.max_height >= 2160
                      ? '4K UHD'
                      : video.max_height >= 1440
                      ? '2K QHD'
                      : `${video.max_height}p MAX`}
                  </span>
                )}
                {video.has_hdr && (
                  <span className="rounded-lg bg-black/70 px-2 py-1 font-mono text-[11px] font-bold text-amber-300 backdrop-blur-md">
                    HDR
                  </span>
                )}
                {video.max_fps && video.max_fps >= 48 && (
                  <span className="rounded-lg bg-black/70 px-2 py-1 font-mono text-[11px] font-semibold text-white backdrop-blur-md">
                    {video.max_fps}FPS
                  </span>
                )}
              </div>

              {video.duration && (
                <span className="absolute bottom-3 right-3 rounded-lg bg-black/80 px-2 py-0.5 font-mono text-xs font-semibold text-white backdrop-blur-sm">
                  {formatDuration(video.duration)}
                </span>
              )}
            </div>
          </div>

          {/* Meta & Quick CTA */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                  <User className="h-3.5 w-3.5 text-brand-500" />
                  {video.channel}
                </span>
                {video.view_count != null && (
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    {formatCompactNumber(video.view_count)} views
                  </span>
                )}
                {video.duration != null && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDuration(video.duration)}
                  </span>
                )}
                {video.upload_date && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatUploadDate(video.upload_date)}
                  </span>
                )}
              </div>

              <h2 className="mt-2.5 font-display text-xl font-bold leading-snug text-zinc-900 dark:text-white sm:text-2xl">
                {video.title}
              </h2>

              {video.description && (
                <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-sm">
                  {video.description}
                </p>
              )}
            </div>

            {/* Selected summary + primary download/pay CTA */}
            <div className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Selected Tier
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        isOwner || selectedPaise <= 0
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          : 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
                      }`}
                    >
                      {selectedPriceLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-zinc-900 dark:text-white">
                    {selectedOption?.label || selectedMeta.label}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {selectedOption?.sublabel}
                    {selectedOption?.filesize_bytes
                      ? ` · ~${formatBytes(selectedOption.filesize_bytes)}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noreferrer"
                    className="surface-card flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                    title="Open on YouTube"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    disabled={isEnqueuing}
                    onClick={() => onDownload(selectedPreset, video)}
                    className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60 sm:flex-none ${
                      isPaidOrder
                        ? 'bg-gradient-to-r from-brand-500 via-brand-600 to-gold-500 shadow-brand-500/25'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/25'
                    }`}
                  >
                    {isPaidOrder ? (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        <span>Pay {selectedPriceLabel} & Download</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <span>{isOwner ? 'Owner Free · Save' : 'Download FREE'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 border-t border-zinc-200/70 pt-2.5 text-xs text-zinc-600 dark:border-white/[0.06] dark:text-zinc-400">
                <input
                  type="checkbox"
                  checked={autoSaveToDevice}
                  onChange={(e) => onToggleAutoSave(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-brand-500"
                />
                <span>Auto-save file to my device&apos;s Downloads folder when finished</span>
              </label>
            </div>
          </div>
        </div>

        {/* Quality Source Disclaimer Banner */}
        <div className="mx-5 mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200 sm:mx-7">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p>
            <strong>Important Quality Notice:</strong> {QUALITY_DISCLAIMER}
            {sourceCapped && video.max_height && (
              <span className="ml-1 font-semibold">
                (This video&apos;s original max on YouTube is {video.max_height}p.)
              </span>
            )}
          </p>
        </div>

        {/* Format Picker Grid */}
        <div className="border-t border-zinc-200/80 bg-zinc-50/40 p-5 dark:border-white/10 dark:bg-black/20 sm:p-7">
          {/* Video Formats */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Film className="h-4 w-4 text-brand-500" />
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
              Video Quality Presets
            </h3>
            <span className="rounded-full bg-zinc-200/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
              144p & 360p FREE · HD–4K Razorpay
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {videoFormats.map((fmt) => {
              const preset = (fmt.preset || 'max') as QualityPreset;
              const isSelected = selectedPreset === preset;
              const meta = getPresetMeta(preset);
              const pricePaise = fmt.price_paise ?? meta.pricePaise;
              const priceBadge = isOwner
                ? 'OWNER FREE'
                : pricePaise <= 0
                ? 'FREE'
                : fmt.price_label || meta.priceLabel;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setSelectedPreset(preset)}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-brand-500 bg-brand-500/[0.07] ring-1 ring-brand-500/40'
                      : 'border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-white/10 dark:bg-zinc-900/70 dark:hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display text-sm font-bold text-zinc-900 dark:text-white">
                        {fmt.label}
                      </span>
                      {fmt.hdr && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-600 dark:text-amber-300">
                          HDR
                        </span>
                      )}
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                        isSelected
                          ? 'border-brand-500 bg-brand-500 text-white'
                          : 'border-zinc-300 dark:border-white/20'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">{fmt.sublabel}</p>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          isOwner || pricePaise <= 0
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
                        }`}
                      >
                        {priceBadge}
                      </span>
                      {fmt.is_best && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-brand-500 to-gold-500 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                          <Sparkles className="h-2.5 w-2.5" />
                          MAX
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {fmt.filesize_bytes ? `~${formatBytes(fmt.filesize_bytes)}` : 'Auto'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Audio Formats */}
          {audioFormats.length > 0 && (
            <div className="mt-6">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Music className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Audio Only</h3>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                  Standard M4A FREE · MAX MP3 ₹2.90
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {audioFormats.map((fmt) => {
                  const preset = (fmt.preset || 'audio_m4a') as QualityPreset;
                  const isSelected = selectedPreset === preset;
                  const meta = getPresetMeta(preset);
                  const pricePaise = fmt.price_paise ?? meta.pricePaise;
                  const priceBadge = isOwner
                    ? 'OWNER FREE'
                    : pricePaise <= 0
                    ? 'FREE'
                    : fmt.price_label || meta.priceLabel;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setSelectedPreset(preset)}
                      className={`flex items-center justify-between rounded-2xl border p-3.5 text-left transition-all ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                          : 'border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-white/10 dark:bg-zinc-900/70 dark:hover:border-white/25'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-display text-sm font-bold text-zinc-900 dark:text-white">
                            {fmt.label}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              isOwner || pricePaise <= 0
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                : 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
                            }`}
                          >
                            {priceBadge}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {fmt.sublabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                          {fmt.filesize_bytes ? `~${formatBytes(fmt.filesize_bytes)}` : 'Auto'}
                        </span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            isSelected
                              ? 'border-amber-500 bg-amber-500 text-white'
                              : 'border-zinc-300 dark:border-white/20'
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.section>
  );
}

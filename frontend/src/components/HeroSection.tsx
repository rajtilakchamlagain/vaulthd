import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ClipboardPaste,
  Layers,
  Link2,
  Loader2,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { detectUrlType, QUALITY_PRESET_OPTIONS } from '../lib/format';
import type { QualityPreset } from '../types';

interface HeroSectionProps {
  url: string;
  onUrlChange: (val: string) => void;
  defaultQuality: QualityPreset;
  onDefaultQualityChange: (q: QualityPreset) => void;
  onInspect: (overrideUrl?: string) => void;
  isLoading: boolean;
  error: string | null;
  onClearError: () => void;
  compact?: boolean;
  ffmpegAvailable: boolean | null;
}

const SAMPLE_LINKS = [
  {
    label: '4K Nature Sample',
    url: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    kind: 'video' as const,
  },
  {
    label: 'Big Buck Bunny 4K',
    url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    kind: 'video' as const,
  },
  {
    label: 'Sample Playlist',
    url: 'https://www.youtube.com/playlist?list=PLMC9KNkIncKtPzgY-5rmhvj7fax8fdxoj',
    kind: 'playlist' as const,
  },
];

export function HeroSection({
  url,
  onUrlChange,
  defaultQuality,
  onDefaultQualityChange,
  onInspect,
  isLoading,
  error,
  onClearError,
  compact = false,
  ffmpegAvailable,
}: HeroSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const detectedType = detectUrlType(url);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onUrlChange(text.trim());
        onClearError();
        if (detectUrlType(text.trim())) {
          onInspect(text.trim());
        }
      }
    } catch {
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onInspect();
  };

  return (
    <section
      className={`relative overflow-hidden ${compact ? 'pb-5 pt-5 sm:pb-6 sm:pt-8' : 'pb-10 pt-8 sm:pb-14 sm:pt-16 lg:pt-20'}`}
    >
      {/* Contained aurora & subtle grid */}
      <div className="hero-aurora pointer-events-none absolute inset-0" />
      <div className="bg-grid-subtle pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_76%)]" />

      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
        {!compact && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/25 bg-brand-500/10 px-3 py-1 text-[11px] font-semibold text-brand-600 dark:text-brand-300 sm:gap-2 sm:px-3.5 sm:text-xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>8K · 4K HDR · 1080p60 · Playlists</span>
            </div>

            <h1 className="mt-4 font-display text-[2rem] font-bold leading-[1.08] tracking-tight text-zinc-900 dark:text-white sm:mt-5 sm:text-5xl lg:text-6xl">
              Save YouTube in{' '}
              <span className="gradient-text">Maximum HD</span>
              <br className="hidden sm:block" /> Straight to Your Gallery
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400 sm:mt-4 sm:text-base">
              Paste any video or playlist link. Pick exactly what you want, merge highest-bitrate
              video & audio with FFmpeg, and keep everything inside your smooth built-in gallery.
            </p>
          </motion.div>
        )}

        {/* Omnibar */}
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: compact ? 0 : 0.08 }}
          className={`mx-auto ${compact ? 'mt-0' : 'mt-8'} max-w-3xl`}
        >
          <div className="group relative rounded-2xl border border-zinc-200 bg-white/95 p-2 shadow-xl shadow-black/5 backdrop-blur-xl transition-all focus-within:border-brand-500/60 focus-within:shadow-glow dark:border-white/12 dark:bg-zinc-900/90 dark:shadow-black/50">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {/* Input row */}
              <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-1.5">
                {detectedType === 'playlist' ? (
                  <Layers className="h-5 w-5 shrink-0 text-amber-500" />
                ) : detectedType === 'video' ? (
                  <Play className="h-5 w-5 shrink-0 text-brand-500" />
                ) : (
                  <Link2 className="h-5 w-5 shrink-0 text-zinc-400" />
                )}

                <input
                  ref={inputRef}
                  type="url"
                  inputMode="url"
                  value={url}
                  onChange={(e) => {
                    onUrlChange(e.target.value);
                    if (error) onClearError();
                  }}
                  placeholder="Paste YouTube video or playlist URL…"
                  className="min-w-0 flex-1 bg-transparent text-base font-medium text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-white dark:placeholder:text-zinc-500 sm:text-[15px]"
                  autoComplete="off"
                  spellCheck={false}
                />

                {url ? (
                  <button
                    type="button"
                    onClick={() => {
                      onUrlChange('');
                      onClearError();
                      inputRef.current?.focus();
                    }}
                    className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-white"
                    aria-label="Clear URL"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePaste}
                    className="flex shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition active:scale-95 hover:border-zinc-300 hover:text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>Paste</span>
                  </button>
                )}
              </div>

              {/* Divider */}
              <div className="hidden h-7 w-px bg-zinc-200 dark:bg-white/10 sm:block" />

              {/* Quality selector + Submit */}
              <div className="grid grid-cols-[auto_1fr] items-center gap-2 sm:flex">
                <div className="relative flex items-center">
                  <select
                    value={defaultQuality}
                    onChange={(e) => onDefaultQualityChange(e.target.value as QualityPreset)}
                    aria-label="Preferred download quality"
                    className="h-12 cursor-pointer appearance-none rounded-xl border border-zinc-200 bg-zinc-50 pl-3.5 pr-8 font-mono text-xs font-semibold text-zinc-800 transition focus:border-brand-500 focus:outline-none dark:border-white/10 dark:bg-zinc-800/80 dark:text-zinc-100 sm:h-11"
                  >
                    {QUALITY_PRESET_OPTIONS.map((q) => (
                      <option key={q.value} value={q.value}>
                        {q.shortLabel} ({q.priceLabel})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                </div>

                <button
                  type="submit"
                  disabled={isLoading || !url.trim()}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 px-5 text-sm font-semibold text-white shadow-lg shadow-brand-500/25 transition hover:from-brand-400 hover:to-brand-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 sm:h-11"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Analyzing</span>
                    </>
                  ) : (
                    <>
                      <span>{detectedType === 'playlist' ? 'Load Playlist' : 'Inspect'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Detected mode pill + keyboard hint */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            {detectedType === 'playlist' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-medium text-amber-600 dark:text-amber-300">
                <Layers className="h-3 w-3" />
                Playlist detected — selective & batch download ready
              </span>
            ) : detectedType === 'video' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/15 px-2.5 py-0.5 font-medium text-brand-600 dark:text-brand-300">
                <Play className="h-3 w-3" />
                Single video detected — full HD format inspector ready
              </span>
            ) : (
              <div className="no-scrollbar -mx-4 flex items-center justify-start gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
                <span className="hidden shrink-0 sm:inline">Quick try:</span>
                {SAMPLE_LINKS.map((s) => (
                  <button
                    key={s.url}
                    type="button"
                    onClick={() => {
                      onUrlChange(s.url);
                      onClearError();
                      onInspect(s.url);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/80 px-3 py-1.5 text-xs font-medium text-zinc-700 transition active:scale-95 hover:border-brand-500/40 hover:text-brand-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:border-brand-400/50 dark:hover:text-brand-300 sm:px-2.5 sm:py-0.5"
                  >
                    {s.kind === 'playlist' ? (
                      <Layers className="h-3 w-3 text-amber-500" />
                    ) : (
                      <Play className="h-3 w-3 text-brand-500" />
                    )}
                    <span>{s.label}</span>
                  </button>
                ))}
                <span className="ml-1 hidden font-mono text-[10px] text-zinc-400 md:inline">
                  ⌘K / focus
                </span>
              </div>
            )}
          </div>

          {/* FFmpeg warning if unavailable */}
          {ffmpegAvailable === false && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                FFmpeg not detected — downloads will use progressive streams. Install FFmpeg (or
                `imageio-ffmpeg`) for 4K / 1080p60 merging.
              </span>
            </div>
          )}

          {/* Error alert */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mx-auto mt-4 flex max-w-2xl items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-left text-xs text-rose-700 dark:text-rose-300 sm:text-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="flex-1">{error}</span>
            </motion.div>
          )}
        </motion.form>
      </div>
    </section>
  );
}

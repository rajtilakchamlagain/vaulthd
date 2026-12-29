import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ChevronDown,
  Cpu,
  Film,
  FolderArchive,
  Gauge,
  Heart,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { QUALITY_DISCLAIMER } from '../lib/format';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'True MAX Quality Merging',
    desc: 'Automatically grabs the highest adaptive video (up to 8K / 4K HDR / 1080p60) and pairs it with studio-bitrate audio using FFmpeg.',
  },
  {
    icon: Layers,
    title: 'Selective Playlist Studio',
    desc: 'Paste a 50-video playlist, filter by keyword, select by range (1-5, 8), override quality per track, and download only what you need.',
  },
  {
    icon: Film,
    title: 'Built-In Cinema Gallery',
    desc: 'Every download lands in a crisp, searchable gallery organized by playlist album with instant HTML5 playback, favorites, and stats.',
  },
  {
    icon: Zap,
    title: 'Live Speed & Progress Queue',
    desc: 'Real-time Server-Sent Events track download percentage, MB/s throughput, ETA, and FFmpeg merge status with instant cancel.',
  },
  {
    icon: FolderArchive,
    title: 'One-Click ZIP Batch Export',
    desc: 'Multi-select downloaded videos or entire playlist albums in your gallery and export them together in a single clean archive.',
  },
  {
    icon: Gauge,
    title: 'Buttery Smooth & Zero Ads',
    desc: 'No pop-ups, no fake download buttons, no countdown timers. Fast keyboard shortcuts (⌘K) and dark/light cinema modes.',
  },
];

const QUALITY_ROWS = [
  { tier: 'Audio Only (M4A)', res: 'Standard AAC', price: 'FREE', isFree: true, codec: 'M4A', bestFor: 'Lightweight audio listening' },
  { tier: 'MAX Quality Audio', res: '320kbps Studio', price: '₹2.90', isFree: false, codec: 'MP3', bestFor: 'Crystal-clear music & podcasts' },
  { tier: '144p & 360p', res: '256×144 / 640×360', price: 'FREE', isFree: true, codec: 'MP4', bestFor: 'Data saver & quick mobile previews (360p is closest YouTube tier to 340p)' },
  { tier: '480p SD', res: '854×480', price: '₹1', isFree: false, codec: 'MP4', bestFor: 'Clear compact downloads' },
  { tier: 'HD (720p)', res: '1280×720', price: '₹1.90', isFree: false, codec: 'H.264 / MP4', bestFor: 'Crisp phone & tablet playback' },
  { tier: 'Full HD / UHD (1080p)', res: '1920×1080 (30/60fps)', price: '₹2.90', isFree: false, codec: 'H.264 / MP4', bestFor: 'Smooth Full HD cinema quality' },
  { tier: '2K Quad HD', res: '2560×1440', price: '₹3.90', isFree: false, codec: 'VP9 / MP4', bestFor: 'Sharp desktop & creator edits' },
  { tier: '4K Ultra HD / MAX', res: '3840×2160 (up to 8K)', price: '₹4.90', isFree: false, codec: 'AV1 / VP9 / MP4', bestFor: 'Maximum clarity uploaded on YouTube' },
];

const FAQS = [
  {
    q: 'If a YouTube video is only 1080p and I pick 4K, what do I get?',
    a: QUALITY_DISCLAIMER,
  },
  {
    q: 'How are payments handled securely?',
    a: 'All paid downloads use Razorpay Checkout (UPI, Cards, Netbanking, Wallets). Totals are calculated and verified cryptographically on the server before any paid download starts.',
  },
  {
    q: 'How does the website owner download everything for free?',
    a: 'Set a private ADMIN_BYPASS_KEY in backend/.env on your server. Only you can unlock Owner Free Access from the key button in the navbar — regular live visitors must pay for paid tiers via Razorpay.',
  },
  {
    q: 'Can I download only selected videos from a YouTube playlist?',
    a: 'Yes. Paste any playlist link to launch the Selective Playlist Studio. Check or uncheck individual items, filter by title, use range selection (like "1-5, 8"), override quality per video, and pay/download only what you select.',
  },
  {
    q: 'Where do downloads go on PC vs. phone?',
    a: 'Every download lands in your built-in VaultHD Gallery first. Enable "Auto-save to my device" or click Save File to drop MP4s into your PC Downloads folder. On phones, tap Share to send the MP4 directly into Photos / Gallery.',
  },
];

export function MarketingSections() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 pb-28 pt-4 sm:space-y-20 sm:px-6 sm:pt-6 md:pb-16 lg:px-8">
      {/* 3-Step Workflow */}
      <section aria-labelledby="how-heading">
        <div className="text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-500">
            Effortless Workflow
          </p>
          <h2 id="how-heading" className="mt-2 font-display text-2xl font-bold sm:text-3xl">
            From Link to HD Gallery in 3 Steps
          </h2>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Paste Link',
              desc: 'Drop a YouTube video, Short, or playlist URL. VaultHD auto-detects the format instantly.',
            },
            {
              step: '02',
              title: 'Pick Quality & Videos',
              desc: 'Select MAX 4K/8K, 1080p60, or MP3 — and check only the playlist items you actually want.',
            },
            {
              step: '03',
              title: 'Stream & Save',
              desc: 'Watch live speed progress, play instantly in the Gallery, or export a clean ZIP archive.',
            },
          ].map((s) => (
            <div key={s.step} className="surface-card relative rounded-2xl p-6">
              <span className="font-mono text-3xl font-bold text-brand-500/25">{s.step}</span>
              <h3 className="mt-2 font-display text-lg font-bold text-zinc-900 dark:text-white">
                {s.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {s.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Grid */}
      <section aria-labelledby="features-heading">
        <div className="text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-500">
            Engineered for Speed
          </p>
          <h2 id="features-heading" className="mt-2 font-display text-2xl font-bold sm:text-3xl">
            Built Like a Pro Media App
          </h2>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="surface-card group rounded-2xl p-6 transition hover:-translate-y-0.5 hover:border-brand-500/35"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500/15 to-gold-500/15 text-brand-500 transition-transform group-hover:scale-110">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-zinc-900 dark:text-white">
                  {f.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pricing & Quality Matrix */}
      <section aria-labelledby="matrix-heading" className="surface-card overflow-hidden rounded-3xl">
        <div className="flex flex-col gap-2 border-b border-zinc-200/80 p-6 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="matrix-heading" className="font-display text-xl font-bold">
              Transparent Per-Video Pricing & Quality Matrix
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Start free with Audio, 144p, and 360p — pay only for HD, UHD, 2K, 4K, or MAX Audio via Razorpay.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            <Cpu className="h-3.5 w-3.5" />
            Secured by Razorpay
          </span>
        </div>

        <div className="flex items-start gap-2.5 border-b border-amber-500/20 bg-amber-500/10 px-6 py-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p>
            <strong>Quality Disclaimer:</strong> {QUALITY_DISCLAIMER}
          </p>
        </div>

        {/* Mobile-first stacked pricing cards (zero horizontal scrolling!) */}
        <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] md:hidden">
          {QUALITY_ROWS.map((row) => (
            <div key={row.tier} className="flex items-start justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-zinc-900 dark:text-white">
                  {row.tier}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {row.res} · {row.codec}
                </p>
                <p className="mt-1 text-xs leading-snug text-zinc-600 dark:text-zinc-400">
                  {row.bestFor}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-xs font-bold ${
                  row.isFree
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
                }`}
              >
                {row.price}
              </span>
            </div>
          ))}
        </div>

        {/* Desktop table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200/80 text-xs uppercase tracking-wider text-zinc-500 dark:border-white/10">
                <th className="px-6 py-3 font-semibold">Tier</th>
                <th className="px-6 py-3 font-semibold">Resolution</th>
                <th className="px-6 py-3 font-semibold">Price / Video</th>
                <th className="px-6 py-3 font-semibold">Format</th>
                <th className="px-6 py-3 font-semibold">Best For</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
              {QUALITY_ROWS.map((row) => (
                <tr key={row.tier} className="hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]">
                  <td className="px-6 py-3.5 font-display font-bold text-zinc-900 dark:text-white">
                    {row.tier}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                    {row.res}
                  </td>
                  <td className="px-6 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                        row.isFree
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          : 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
                      }`}
                    >
                      {row.price}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                    {row.codec}
                  </td>
                  <td className="px-6 py-3.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {row.bestFor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-heading" className="mx-auto max-w-3xl">
        <div className="text-center">
          <h2 id="faq-heading" className="font-display text-2xl font-bold sm:text-3xl">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mt-7 space-y-2.5">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="surface-card overflow-hidden rounded-2xl">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="font-display text-sm font-bold text-zinc-900 dark:text-white sm:text-base">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-brand-500' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <p className="border-t border-zinc-200/70 px-5 py-4 text-sm leading-relaxed text-zinc-600 dark:border-white/[0.06] dark:text-zinc-400">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-200/80 pt-8 dark:border-white/10">
        <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <span>
              Use responsibly: download only videos you own, Creative Commons media, or content
              you have permission to save.
            </span>
          </div>
          <p className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-zinc-500">
            <span>VaultHD</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              Made with <Heart className="h-3 w-3 fill-brand-500 text-brand-500" /> for smooth HD
            </span>
          </p>
        </div>
      </footer>
    </div>
  );
}

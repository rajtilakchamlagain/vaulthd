import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Download,
  Film,
  Grid3X3,
  Info,
  KeyRound,
  Moon,
  Sparkles,
  Sun,
  Unlock,
  X,
} from 'lucide-react';
import type { ActiveTab, ToastMessage } from '../types';

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  galleryCount: number;
  activeDownloadCount: number;
  onOpenQueue: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  backendOnline: boolean | null;
  isOwner: boolean;
  onOpenOwnerModal: () => void;
}

export function Navbar({
  activeTab,
  onTabChange,
  galleryCount,
  activeDownloadCount,
  onOpenQueue,
  darkMode,
  onToggleTheme,
  backendOnline,
  isOwner,
  onOpenOwnerModal,
}: NavbarProps) {
  return (
    <header className="glass-nav sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onTabChange('discover')}
          className="group flex items-center gap-2.5 focus:outline-none"
          aria-label="VaultHD Home"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-gold-500 shadow-lg shadow-brand-500/25 transition-transform duration-200 group-hover:scale-105">
            <Film className="h-4.5 w-4.5 text-white" strokeWidth={2.4} />
          </div>
          <div className="flex flex-col text-left">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-lg font-bold tracking-tight leading-none">
                Vault<span className="gradient-text">HD</span>
              </span>
              <span className="hidden rounded-md border border-brand-500/25 bg-brand-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-brand-500 sm:inline-block">
                4K
              </span>
            </div>
            <span className="hidden text-[11px] font-medium text-zinc-500 dark:text-zinc-400 sm:block">
              Ultra-HD Gallery Studio
            </span>
          </div>
        </button>

        {/* Segmented Navigation */}
        <nav
          className="surface-subtle relative flex items-center rounded-full p-1"
          aria-label="Primary navigation"
        >
          {[
            { id: 'discover' as const, label: 'Downloader', icon: Sparkles },
            {
              id: 'gallery' as const,
              label: 'Gallery',
              icon: Grid3X3,
              badge: galleryCount > 0 ? galleryCount : undefined,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative z-10 flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${
                  active
                    ? 'text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-brand-500 to-brand-600 shadow-md shadow-brand-500/30"
                  />
                )}
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`ml-0.5 rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Status indicator */}
          <div
            className="hidden items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/60 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400 md:flex"
            title={
              backendOnline === true
                ? 'Backend engine ready (yt-dlp + FFmpeg)'
                : backendOnline === false
                ? 'Backend server offline'
                : 'Checking engine status'
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                backendOnline === true
                  ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                  : backendOnline === false
                  ? 'bg-amber-500'
                  : 'bg-zinc-400 animate-pulse'
              }`}
            />
            <span>{backendOnline === true ? 'HD Engine' : backendOnline === false ? 'Offline' : 'Syncing'}</span>
          </div>

          {/* Owner Free Access button */}
          <button
            type="button"
            onClick={onOpenOwnerModal}
            className={`flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition sm:px-3 ${
              isOwner
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : 'surface-card text-zinc-500 hover:border-zinc-400/40 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
            title={isOwner ? 'Owner Free Access active' : 'Owner Free Access login'}
            aria-label="Owner access"
          >
            {isOwner ? (
              <>
                <Unlock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Owner FREE</span>
              </>
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Queue drawer trigger */}
          <button
            type="button"
            onClick={onOpenQueue}
            className="surface-card relative flex h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold transition hover:border-brand-500/40 sm:px-3.5"
            aria-label="Open download queue"
          >
            <Download className={`h-3.5 w-3.5 ${activeDownloadCount > 0 ? 'text-brand-500 animate-bounce' : ''}`} />
            <span className="hidden sm:inline">Queue</span>
            {activeDownloadCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 font-mono text-[10px] font-bold text-white shadow-sm shadow-brand-500/40">
                {activeDownloadCount}
              </span>
            )}
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="surface-card flex h-9 w-9 items-center justify-center rounded-full transition hover:border-zinc-400/40 dark:hover:border-white/25"
            aria-label="Toggle color theme"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-zinc-700" />}
          </button>
        </div>
      </div>
    </header>
  );
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-zinc-200/80 bg-white/95 p-3.5 shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/95"
          >
            <div
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                toast.type === 'success'
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : toast.type === 'error'
                  ? 'bg-rose-500/15 text-rose-500'
                  : 'bg-sky-500/15 text-sky-500'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

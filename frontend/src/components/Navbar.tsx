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
    <>
      <header className="glass-nav safe-top sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onTabChange('discover')}
            className="group flex items-center gap-2.5 focus:outline-none"
            aria-label="VaultHD Home"
          >
            <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-gold-500 shadow-lg shadow-brand-500/25 transition-transform duration-200 group-hover:scale-105 sm:h-9 sm:w-9">
              <Film className="h-4 w-4 text-white sm:h-4.5 sm:w-4.5" strokeWidth={2.4} />
            </div>
            <div className="flex flex-col text-left">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-base font-bold leading-none tracking-tight sm:text-lg">
                  Vault<span className="gradient-text">HD</span>
                </span>
                <span className="rounded-md border border-brand-500/25 bg-brand-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-brand-500 sm:text-[10px]">
                  4K
                </span>
              </div>
              <span className="hidden text-[11px] font-medium text-zinc-500 dark:text-zinc-400 sm:block">
                Ultra-HD Gallery Studio
              </span>
            </div>
          </button>

          {/* Desktop Segmented Navigation (phones use bottom dock below) */}
          <nav
            className="surface-subtle relative hidden items-center rounded-full p-1 md:flex"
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
                  className={`relative z-10 flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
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
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Status indicator (compact dot on phone, full pill on tablet+) */}
            <div
              className="flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/60 px-2 py-1 text-[10px] font-semibold text-zinc-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400 sm:px-2.5 sm:text-[11px]"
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
                    ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]'
                    : backendOnline === false
                    ? 'bg-amber-500'
                    : 'bg-zinc-400 animate-pulse'
                }`}
              />
              <span className="hidden sm:inline">
                {backendOnline === true ? 'HD Engine' : backendOnline === false ? 'Offline' : 'Syncing'}
              </span>
              <span className="sm:hidden">
                {backendOnline === true ? 'Live' : backendOnline === false ? 'Off' : '…'}
              </span>
            </div>

            {/* Owner Free Access button */}
            <button
              type="button"
              onClick={onOpenOwnerModal}
              className={`flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition active:scale-95 sm:px-3 ${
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

            {/* Queue drawer trigger (desktop; mobile uses bottom dock Queue tab) */}
            <button
              type="button"
              onClick={onOpenQueue}
              className="surface-card relative hidden h-9 items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition hover:border-brand-500/40 md:flex"
              aria-label="Open download queue"
            >
              <Download
                className={`h-3.5 w-3.5 ${activeDownloadCount > 0 ? 'animate-bounce text-brand-500' : ''}`}
              />
              <span>Queue</span>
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
              className="surface-card flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95 hover:border-zinc-400/40 dark:hover:border-white/25"
              aria-label="Toggle color theme"
            >
              {darkMode ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-zinc-700" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Native-Style Mobile Bottom Tab Dock */}
      <nav
        aria-label="Mobile navigation"
        className="mobile-dock safe-bottom fixed inset-x-0 bottom-0 z-40 md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1 px-3 pt-1.5">
          <button
            type="button"
            onClick={() => onTabChange('discover')}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold transition active:scale-95 ${
              activeTab === 'discover'
                ? 'text-brand-500'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {activeTab === 'discover' && (
              <motion.span
                layoutId="mobile-dock-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-gradient-to-r from-brand-500 to-gold-500"
              />
            )}
            <Sparkles className="h-5 w-5" strokeWidth={activeTab === 'discover' ? 2.4 : 1.9} />
            <span>Download</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('gallery')}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold transition active:scale-95 ${
              activeTab === 'gallery'
                ? 'text-brand-500'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {activeTab === 'gallery' && (
              <motion.span
                layoutId="mobile-dock-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-gradient-to-r from-brand-500 to-gold-500"
              />
            )}
            <div className="relative">
              <Grid3X3 className="h-5 w-5" strokeWidth={activeTab === 'gallery' ? 2.4 : 1.9} />
              {galleryCount > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 font-mono text-[9px] font-bold text-white dark:bg-white dark:text-zinc-900">
                  {galleryCount}
                </span>
              )}
            </div>
            <span>Gallery</span>
          </button>

          <button
            type="button"
            onClick={onOpenQueue}
            className="relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold text-zinc-500 transition active:scale-95 dark:text-zinc-400"
          >
            <div className="relative">
              <Download
                className={`h-5 w-5 ${activeDownloadCount > 0 ? 'animate-bounce text-brand-500' : ''}`}
                strokeWidth={activeDownloadCount > 0 ? 2.4 : 1.9}
              />
              {activeDownloadCount > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 font-mono text-[9px] font-bold text-white shadow-sm shadow-brand-500/50">
                  {activeDownloadCount}
                </span>
              )}
            </div>
            <span>Queue</span>
          </button>
        </div>
      </nav>
    </>
  );
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div className="pointer-events-none fixed bottom-24 right-0 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 md:bottom-5 md:right-5 md:px-0">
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

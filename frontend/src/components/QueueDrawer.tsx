import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { formatEta, formatSpeed } from '../lib/format';
import type { DownloadTask } from '../types';

interface QueueDrawerProps {
  open: boolean;
  onClose: () => void;
  tasks: DownloadTask[];
  onCancel: (taskId: string) => void;
  onClearFinished: () => void;
  onOpenGalleryItem: (galleryItemId: string) => void;
}

export function QueueDrawer({
  open,
  onClose,
  tasks,
  onCancel,
  onClearFinished,
  onOpenGalleryItem,
}: QueueDrawerProps) {
  const activeCount = tasks.filter(
    (t) => t.status === 'queued' || t.status === 'fetching' || t.status === 'downloading' || t.status === 'merging'
  ).length;
  const finishedCount = tasks.length - activeCount;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            className="safe-bottom fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] w-full flex-col rounded-t-3xl border-t border-zinc-200 bg-white shadow-2xl dark:border-white/10 dark:bg-zinc-950 md:inset-x-auto md:right-0 md:top-0 md:h-full md:max-h-none md:max-w-md md:rounded-none md:border-l md:border-t-0"
          >
            {/* Mobile grab handle */}
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700 md:hidden" />
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-white/10">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                  Download Queue
                </h2>
                <p className="text-xs text-zinc-500">
                  {activeCount > 0 ? `${activeCount} active` : 'Idle'} · {tasks.length} total
                </p>
              </div>
              <div className="flex items-center gap-2">
                {finishedCount > 0 && (
                  <button
                    type="button"
                    onClick={onClearFinished}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-900 dark:border-white/10 dark:text-zinc-400 dark:hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-300"
                  aria-label="Close queue"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Tasks */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {tasks.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 dark:bg-white/5">
                    <Download className="h-6 w-6" />
                  </div>
                  <p className="mt-4 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                    Queue is empty
                  </p>
                  <p className="mt-1 max-w-[240px] text-xs text-zinc-500">
                    Start downloading a single HD video or selected playlist items to track live
                    progress here.
                  </p>
                </div>
              ) : (
                tasks.map((task) => {
                  const isWorking =
                    task.status === 'queued' ||
                    task.status === 'fetching' ||
                    task.status === 'downloading' ||
                    task.status === 'merging';
                  return (
                    <div
                      key={task.task_id}
                      className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-white/10 dark:bg-zinc-900/70"
                    >
                      <div className="flex gap-3">
                        <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
                          {task.thumbnail ? (
                            <img
                              src={task.thumbnail}
                              alt={task.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <Loader2 className="h-4 w-4 animate-spin text-zinc-500" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-2 text-xs font-bold leading-snug text-zinc-900 dark:text-zinc-100">
                              {task.title}
                            </p>
                            {isWorking && (
                              <button
                                type="button"
                                onClick={() => onCancel(task.task_id)}
                                className="rounded p-1 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-500"
                                title="Cancel download"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-zinc-500">
                            <span className="rounded bg-zinc-200/80 px-1.5 py-0.5 font-mono font-semibold text-zinc-700 dark:bg-white/10 dark:text-zinc-300">
                              {task.quality_label}
                            </span>
                            <span className="truncate">{task.stage_label}</span>
                          </div>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="mt-3">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
                          <div
                            style={{ width: `${Math.max(isWorking ? 4 : 0, task.progress)}%` }}
                            className={`h-full rounded-full transition-all duration-300 ${
                              task.status === 'completed'
                                ? 'bg-emerald-500'
                                : task.status === 'error'
                                ? 'bg-rose-500'
                                : task.status === 'cancelled'
                                ? 'bg-zinc-500'
                                : 'progress-shimmer'
                            }`}
                          />
                        </div>

                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          {task.status === 'completed' ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Saved to Gallery
                            </span>
                          ) : task.status === 'error' ? (
                            <span className="inline-flex items-center gap-1 truncate font-medium text-rose-500">
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{task.error_message || 'Failed'}</span>
                            </span>
                          ) : task.status === 'cancelled' ? (
                            <span className="font-medium text-zinc-500">Cancelled</span>
                          ) : (
                            <span className="font-mono text-zinc-500">
                              {task.progress.toFixed(0)}%
                              {task.speed_bps ? ` · ${formatSpeed(task.speed_bps)}` : ''}
                              {task.eta_seconds ? ` · ${formatEta(task.eta_seconds)}` : ''}
                            </span>
                          )}

                          {task.status === 'completed' && task.gallery_item_id && (
                            <button
                              type="button"
                              onClick={() => onOpenGalleryItem(task.gallery_item_id!)}
                              className="inline-flex items-center gap-1 font-semibold text-brand-500 hover:underline"
                            >
                              <span>Play</span>
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

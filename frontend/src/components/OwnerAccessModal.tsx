import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, KeyRound, Lock, ShieldCheck, Unlock, X } from 'lucide-react';
import { api } from '../lib/api';

interface OwnerAccessModalProps {
  open: boolean;
  onClose: () => void;
  isOwner: boolean;
  adminConfigured: boolean | null;
  onUnlock: (key: string) => void;
  onLock: () => void;
}

export function OwnerAccessModal({
  open,
  onClose,
  isOwner,
  adminConfigured,
  onUnlock,
  onLock,
}: OwnerAccessModalProps) {
  const [keyInput, setKeyInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await api.verifyAdminKey(keyInput.trim());
      onUnlock(keyInput.trim());
      setKeyInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid owner key.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-zinc-950"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    isOwner
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-brand-500/15 text-brand-500'
                  }`}
                >
                  {isOwner ? <Unlock className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                    Owner Free Access
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Bypass Razorpay checkout for your own downloads
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-300"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isOwner ? (
              <div className="mt-5 space-y-4">
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    <strong>Owner Mode is active.</strong> All 4K, 2K, 1080p, MAX Audio, and
                    playlist downloads are unlocked for FREE in this browser. Regular live visitors
                    still see Razorpay pricing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLock();
                    onClose();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200"
                >
                  <Lock className="h-4 w-4" />
                  Lock Owner Mode (Preview Public View)
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {adminConfigured === false && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                    Set <code className="font-mono font-semibold">ADMIN_BYPASS_KEY</code> in{' '}
                    <code className="font-mono font-semibold">backend/.env</code> and restart the
                    server to enable owner free access.
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Enter your secret Owner Key
                  </label>
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => {
                      setKeyInput(e.target.value);
                      setError(null);
                    }}
                    placeholder="ADMIN_BYPASS_KEY from backend/.env"
                    className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm focus:border-brand-500 focus:outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-white"
                    autoFocus
                  />
                </div>

                {error && (
                  <p className="text-xs font-medium text-rose-500">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={loading || !keyInput.trim()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 to-gold-500 text-sm font-bold text-white shadow-lg shadow-brand-500/25 transition hover:brightness-110 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {loading ? 'Verifying…' : 'Unlock Free Access'}
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

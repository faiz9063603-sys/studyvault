import { useState } from 'react';
import { BookOpen, ShieldCheck, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AuthModal() {
  const { authModalOpen, closeAuthModal, signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was canceled.';
      if (msg.includes('popup-closed')) {
        setError('Sign-in window closed before completing.');
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={closeAuthModal}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-sm font-bold text-blue-600 dark:text-blue-400">
              StudyVault
            </p>
            <h2
              id="auth-modal-title"
              className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white"
            >
              Sign in to your library
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign in dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Use your Google account to create your student profile or sign back in.
        </p>

        <ul className="mt-5 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
          <li className="flex items-center gap-2.5">
            <Upload className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            Upload PDF notes and track approval status
          </li>
          <li className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            Sync bookmarks across desktop and mobile
          </li>
          <li className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
            Every student submission is reviewed before publishing
          </li>
        </ul>

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGoogleSignIn()}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.27-.96 2.34-2.04 3.06v2.54h3.3c1.93-1.78 3.04-4.4 3.04-7.5 0-.71-.06-1.4-.18-2.07-.05-.25-.23-.49-.45-.76z"
            />
            <path
              fill="currentColor"
              d="M12.17 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.54c-.91.61-2.08.98-3.47.98-2.67 0-4.93-1.8-5.74-4.22H3.02v2.63C4.7 19.72 8.16 22 12.17 22z"
            />
            <path
              fill="currentColor"
              d="M6.43 13.75a6.06 6.06 0 0 1 0-3.5V7.62H3.02a9.99 9.99 0 0 0 0 8.76l3.41-2.63z"
            />
            <path
              fill="currentColor"
              d="M12.17 6.03c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.24 2.98 14.92 2 12.17 2 8.16 2 4.7 4.28 3.02 7.62l3.41 2.63c.81-2.42 3.07-4.22 5.74-4.22z"
            />
          </svg>
          {busy ? 'Opening Google Sign-In…' : 'Continue with Google'}
        </button>

        <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
          By signing in, you agree to keep uploads original, accurate, and free of copyright infringement.
        </p>
      </div>
    </div>
  );
}

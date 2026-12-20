import { useMemo } from 'react';
import { Bookmark, Clock } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import type { NoteResource } from '../lib/types';

interface BookmarksPageProps {
  onNavigate: (path: string) => void;
  onPreview: (note: NoteResource) => void;
  onDownload: (note: NoteResource) => void;
}

export function BookmarksPage({ onNavigate, onPreview, onDownload }: BookmarksPageProps) {
  const { user, bookmarks, recentlyViewedIds, openAuthModal } = useAuth();
  const { publicNotes } = useData();

  const savedNotes = useMemo(() => {
    const ids = new Set(bookmarks.map((b) => b.noteId));
    return publicNotes.filter((n) => ids.has(n.id));
  }, [bookmarks, publicNotes]);

  const recentNotes = useMemo(() => {
    const map = new Map(publicNotes.map((n) => [n.id, n]));
    return recentlyViewedIds.map((id) => map.get(id)).filter(Boolean) as NoteResource[];
  }, [recentlyViewedIds, publicNotes]);

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10 space-y-14">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          My Study Library
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Access your bookmarked study notes and pick up right where you left off.
        </p>
        {!user && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Bookmarks are saved on this device.{' '}
            <button
              type="button"
              onClick={openAuthModal}
              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Sign in
            </button>{' '}
            to sync your saved library across devices.
          </p>
        )}
      </div>

      {/* Bookmarks */}
      <section>
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <Bookmark className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Bookmarked Notes
          </h2>
          <span className="ml-auto text-xs text-slate-500 font-mono tabular-nums">
            {savedNotes.length}
          </span>
        </div>

        {savedNotes.length === 0 ? (
          <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No bookmarked notes yet. Click the bookmark icon on any note to save it here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/browse')}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Browse notes
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {savedNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onPreview={onPreview}
                onDownload={onDownload}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed */}
      <section>
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Recently Viewed
          </h2>
          <span className="ml-auto text-xs text-slate-500 font-mono tabular-nums">
            {recentNotes.length}
          </span>
        </div>

        {recentNotes.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
            Notes you preview will appear here automatically for quick revision.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {recentNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onPreview={onPreview}
                onDownload={onDownload}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

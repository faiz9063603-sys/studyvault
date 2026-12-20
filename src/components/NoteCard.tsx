import { Bookmark, Download, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { NoteResource } from '../lib/types';
import { formatBytes, formatDate } from '../lib/validation';

interface NoteCardProps {
  note: NoteResource;
  onPreview: (note: NoteResource) => void;
  onDownload: (note: NoteResource) => void;
  showStatus?: boolean;
}

export function NoteCard({ note, onPreview, onDownload, showStatus = false }: NoteCardProps) {
  const { isBookmarked, toggleBookmark } = useAuth();
  const saved = isBookmarked(note.id);

  const statusColor =
    note.status === 'approved'
      ? 'text-emerald-700 dark:text-emerald-400'
      : note.status === 'rejected'
      ? 'text-red-700 dark:text-red-400'
      : 'text-amber-700 dark:text-amber-400';

  const statusLabel =
    note.status === 'approved'
      ? 'Approved'
      : note.status === 'rejected'
      ? 'Rejected'
      : 'Pending review';

  return (
    <article className="group flex h-full flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 transition-colors hover:border-blue-300 dark:hover:border-blue-700/80">
      {/* Quiet unboxed metadata line (zero pill badges) */}
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-blue-700 dark:text-blue-400 leading-5">
          <span>{note.degreeCode}</span>
          <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
          <span>Sem {note.semesterNumber}</span>
          <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
          <span className="text-indigo-700 dark:text-indigo-400">{note.resourceType}</span>
          {showStatus && (
            <>
              <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
              <span className={statusColor}>{statusLabel}</span>
            </>
          )}
        </p>

        <button
          type="button"
          onClick={() => void toggleBookmark(note)}
          aria-label={saved ? 'Remove bookmark' : 'Bookmark note'}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            saved
              ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60'
              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Primary Title */}
      <h3 className="mt-2 font-display text-base font-semibold leading-snug text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
        <button
          type="button"
          onClick={() => onPreview(note)}
          className="text-left focus:outline-none focus-visible:underline"
        >
          {note.title}
        </button>
      </h3>

      {/* Subject & Chapter */}
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 truncate">
        {note.subjectName} — {note.chapterTitle}
      </p>

      {/* Description */}
      <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {note.description}
      </p>

      {note.status === 'rejected' && note.rejectionReason && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">
          Reason: {note.rejectionReason}
        </p>
      )}

      {/* Footer pinned to bottom */}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3.5 text-xs text-slate-500 dark:text-slate-400">
          <div className="min-w-0 truncate">
            <span>{note.contributorName}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="font-mono tabular-nums">{note.fileFormat}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="font-mono tabular-nums">{formatBytes(note.fileSizeBytes)}</span>
          </div>
          <span className="shrink-0 font-mono tabular-nums">{formatDate(note.createdAtMs)}</span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {note.downloadCount.toLocaleString()} downloads
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onPreview(note)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => onDownload(note)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

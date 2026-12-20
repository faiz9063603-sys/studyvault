import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Download,
  ExternalLink,
  Flag,
  Share2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import type { NoteResource } from '../lib/types';
import { formatBytes, formatDate, isSafeHttpOrRelativeUrl } from '../lib/validation';

interface PdfViewerModalProps {
  note: NoteResource | null;
  onClose: () => void;
  onDownload: (note: NoteResource) => void;
  onSelectRelated: (note: NoteResource) => void;
  onReport: (note: NoteResource) => void;
}

export function PdfViewerModal({
  note,
  onClose,
  onDownload,
  onSelectRelated,
  onReport,
}: PdfViewerModalProps) {
  const { isBookmarked, toggleBookmark, recordViewed } = useAuth();
  const { publicNotes } = useData();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!note) return;
    recordViewed(note.id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [note, onClose, recordViewed]);

  if (!note) return null;

  const saved = isBookmarked(note.id);
  const safeUrl = isSafeHttpOrRelativeUrl(note.fileUrl) ? note.fileUrl : '';
  const isPdf = note.fileFormat === 'PDF';

  const relatedNotes = publicNotes
    .filter(
      (n) =>
        n.id !== note.id &&
        (n.subjectId === note.subjectId ||
          (n.degreeId === note.degreeId && n.semesterNumber === note.semesterNumber))
    )
    .slice(0, 4);

  const handleShare = async () => {
    const url = `${window.location.origin}/browse?note=${encodeURIComponent(note.slug || note.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: note.title, text: note.description, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-viewer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-[92vh] w-full max-w-[1200px] flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              {note.degreeCode} · Semester {note.semesterNumber} · {note.subjectName} · {note.resourceType}
            </p>
            <h2
              id="pdf-viewer-title"
              className="mt-1 truncate font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              {note.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void toggleBookmark(note)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                saved
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} />
              <span className="hidden sm:inline">{saved ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Share'}</span>
            </button>

            <button
              type="button"
              onClick={() => onDownload(note)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body split: PDF Preview + Details/Related */}
        <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-3">
          <div className="lg:col-span-2 bg-slate-100 dark:bg-slate-950 flex flex-col min-h-[360px]">
            {isPdf && safeUrl ? (
              <iframe
                src={`${safeUrl}#toolbar=1&navpanes=0`}
                title={note.title}
                className="h-full w-full flex-1 border-0"
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Inline preview is available for PDF files
                </p>
                <p className="mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-400">
                  This resource is a {note.fileFormat} document ({formatBytes(note.fileSizeBytes)}). Download it to read offline.
                </p>
                <button
                  type="button"
                  onClick={() => onDownload(note)}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  Download {note.fileFormat}
                </button>
              </div>
            )}
          </div>

          <aside className="overflow-y-auto border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 p-5 space-y-6 bg-white dark:bg-slate-900">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Resource details
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {note.description}
              </p>

              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-slate-500 dark:text-slate-400">Chapter / Topic</dt>
                  <dd className="text-right font-medium text-slate-900 dark:text-slate-100">{note.chapterTitle}</dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-slate-500 dark:text-slate-400">Contributor</dt>
                  <dd className="text-right font-medium text-slate-900 dark:text-slate-100">{note.contributorName}</dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-slate-500 dark:text-slate-400">Format &amp; Size</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {note.fileFormat} · {formatBytes(note.fileSizeBytes)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-slate-500 dark:text-slate-400">Uploaded</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatDate(note.createdAtMs)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Downloads</dt>
                  <dd className="text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {note.downloadCount.toLocaleString()}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in new tab
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => onReport(note)}
                  className="inline-flex items-center gap-1.5 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 transition-colors"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report issue
                </button>
              </div>
            </div>

            {relatedNotes.length > 0 && (
              <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Related notes
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {relatedNotes.map((rel) => (
                    <li key={rel.id}>
                      <button
                        type="button"
                        onClick={() => onSelectRelated(rel)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-left hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                      >
                        <p className="text-xs text-blue-700 dark:text-blue-400">
                          {rel.degreeCode} · Sem {rel.semesterNumber} · {rel.resourceType}
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white line-clamp-2">
                          {rel.title}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Database,
  Eye,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import type { NoteResource, ReportStatus, ResourceType } from '../lib/types';
import { formatBytes, formatDate, RESOURCE_TYPES } from '../lib/validation';

interface AdminDashboardPageProps {
  onNavigate: (path: string) => void;
  onPreview: (note: NoteResource) => void;
}

type AdminTab = 'overview' | 'pending' | 'notes' | 'curriculum' | 'users' | 'reports';

export function AdminDashboardPage({ onNavigate, onPreview }: AdminDashboardPageProps) {
  const { user, isAdmin, openAuthModal } = useAuth();
  const {
    degrees,
    subjects,
    chapters,
    publicNotes,
    allNotesAdmin,
    reportsAdmin,
    contactMessagesAdmin,
    profilesAdmin,
    refreshAdminData,
    updateNoteStatusAdmin,
    updateNoteAdmin,
    deleteNoteAdmin,
    addDegreeAdmin,
    deleteDegreeAdmin,
    addSubjectAdmin,
    deleteSubjectAdmin,
    addChapterAdmin,
    deleteChapterAdmin,
    updateReportStatusAdmin,
    deleteReportAdmin,
    updateContactStatusAdmin,
    toggleUserAdminRole,
    syncStarterCatalogToFirestore,
  } = useData();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Reject reason modal state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Inline note edit state
  const [editingNote, setEditingNote] = useState<NoteResource | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editType, setEditType] = useState<ResourceType>('PDF Notes');

  // Curriculum forms
  const [degCode, setDegCode] = useState('');
  const [degName, setDegName] = useState('');
  const [degDesc, setDegDesc] = useState('');
  const [subDegreeId, setSubDegreeId] = useState(degrees[0]?.id || 'deg-bscs');
  const [subSem, setSubSem] = useState(4);
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subCredits, setSubCredits] = useState(3);
  const [chSubjectId, setChSubjectId] = useState(subjects[0]?.id || '');
  const [chNum, setChNum] = useState(1);
  const [chTitle, setChTitle] = useState('');

  const pendingNotes = useMemo(
    () => allNotesAdmin.filter((n) => n.status === 'pending'),
    [allNotesAdmin]
  );

  const openReportsCount = useMemo(
    () => reportsAdmin.filter((r) => r.status === 'open' || r.status === 'reviewing').length,
    [reportsAdmin]
  );

  const totalDownloads = useMemo(() => {
    const source = allNotesAdmin.length > 0 ? allNotesAdmin : publicNotes;
    return source.reduce((sum, n) => sum + n.downloadCount, 0);
  }, [allNotesAdmin, publicNotes]);

  const notify = (ok: string) => {
    setErrorMsg('');
    setStatusMsg(ok);
    window.setTimeout(() => setStatusMsg(''), 4000);
  };

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Administrator access required
        </h1>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Admin actions are enforced by server-side token checks and Firestore security rules. Please sign in with an authorized administrator account.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {!user ? (
            <button
              type="button"
              onClick={openAuthModal}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Sign in as Admin
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Return Home
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleSyncCatalog = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const count = await syncStarterCatalogToFirestore();
      notify(`Synced ${count} starter degrees, subjects, chapters, and notes to Firestore.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDegree = async (e: FormEvent) => {
    e.preventDefault();
    if (!degCode.trim() || !degName.trim()) return;
    setBusy(true);
    try {
      await addDegreeAdmin({
        code: degCode.trim(),
        name: degName.trim(),
        description: degDesc.trim() || 'Customizable degree program with eight semesters.',
        semestersCount: 8,
      });
      setDegCode('');
      setDegName('');
      setDegDesc('');
      notify('Added degree program with Semesters 1–8.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add degree.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddSubject = async (e: FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    setBusy(true);
    try {
      await addSubjectAdmin({
        degreeId: subDegreeId,
        semesterNumber: subSem,
        code: subCode.trim(),
        name: subName.trim(),
        creditHours: subCredits,
      });
      setSubCode('');
      setSubName('');
      notify(`Added subject to Semester ${subSem}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add subject.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddChapter = async (e: FormEvent) => {
    e.preventDefault();
    if (!chSubjectId || !chTitle.trim()) return;
    setBusy(true);
    try {
      await addChapterAdmin({
        subjectId: chSubjectId,
        number: chNum,
        title: chTitle.trim(),
      });
      setChTitle('');
      setChNum((n) => n + 1);
      notify('Added chapter to subject.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add chapter.');
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'pending', label: `Pending (${pendingNotes.length})` },
    { id: 'notes', label: `All Notes (${allNotesAdmin.length})` },
    { id: 'curriculum', label: 'Curriculum' },
    { id: 'users', label: `Users (${profilesAdmin.length})` },
    { id: 'reports', label: `Reports (${openReportsCount})` },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Moderate student submissions, manage degrees and Semester 1–8 subjects, and review content reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void refreshAdminData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSyncCatalog()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5" />
            Sync Starter Catalog
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/upload')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Upload Note
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="mt-5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="mt-5 rounded-lg bg-red-50 dark:bg-red-950/50 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-7 flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-px">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' && (
        <div className="mt-8 space-y-8">
          <dl className="grid grid-cols-2 gap-6 border-b border-slate-200 dark:border-slate-800 pb-8 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Live notes in library</dt>
              <dd className="mt-1 font-display text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {publicNotes.length.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Total downloads</dt>
              <dd className="mt-1 font-display text-3xl font-bold text-blue-600 dark:text-blue-400 font-mono tabular-nums">
                {totalDownloads.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Pending submissions</dt>
              <dd className="mt-1 font-display text-3xl font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                {pendingNotes.length.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Open reports</dt>
              <dd className="mt-1 font-display text-3xl font-bold text-red-600 dark:text-red-400 font-mono tabular-nums">
                {openReportsCount.toLocaleString()}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Moderation Queue Snapshot
              </h2>
              {pendingNotes.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  All student submissions have been reviewed.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {pendingNotes.slice(0, 5).map((note) => (
                    <li key={note.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{note.title}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {note.degreeCode} · Sem {note.semesterNumber} · {note.contributorName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('pending')}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                      >
                        Review
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Curriculum Summary
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-slate-600 dark:text-slate-400">Degree programs</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{degrees.length}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-slate-600 dark:text-slate-400">Subjects configured</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{subjects.length}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-slate-600 dark:text-slate-400">Chapters listed</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{chapters.length}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Registered users</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{profilesAdmin.length}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* Pending Moderation Queue */}
      {tab === 'pending' && (
        <div className="mt-8 space-y-4">
          {pendingNotes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-600 dark:text-slate-400">
              No pending student uploads waiting for review.
            </div>
          ) : (
            pendingNotes.map((note) => (
              <div
                key={note.id}
                className="flex flex-col gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    Pending · {note.degreeCode} · Sem {note.semesterNumber} · {note.subjectName} · {note.resourceType}
                  </p>
                  <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                    {note.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                    {note.description}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
                    By {note.contributorName} · {note.fileName} · {formatBytes(note.fileSizeBytes)} · {formatDate(note.createdAtMs)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPreview(note)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateNoteStatusAdmin(note.id, 'approved');
                      notify(`Approved "${note.title}".`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectingId(note.id);
                      setRejectReason('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}

          {rejectingId && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/40 p-5 space-y-3">
              <p className="text-sm font-semibold text-red-900 dark:text-red-200">
                Add optional feedback reason for rejection
              </p>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Blurry scan or duplicate upload…"
                className="h-10 w-full rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-950 px-3 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await updateNoteStatusAdmin(rejectingId, 'rejected', rejectReason);
                    setRejectingId(null);
                    notify('Submission rejected.');
                  }}
                  className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Confirm reject
                </button>
                <button
                  type="button"
                  onClick={() => setRejectingId(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* All Notes Management Table */}
      {tab === 'notes' && (
        <div className="mt-8 space-y-4">
          {allNotesAdmin.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-600 dark:text-slate-400">
              No notes stored in Firestore yet. Click <strong>Sync Starter Catalog</strong> above to populate editable records, or upload a new note.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Program</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Downloads</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allNotesAdmin.map((note) => (
                    <tr key={note.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 max-w-xs">
                        <p className="font-medium text-slate-900 dark:text-white truncate">{note.title}</p>
                        <p className="text-xs text-slate-500 truncate">{note.subjectName}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300 font-mono">
                        {note.degreeCode} S{note.semesterNumber}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs font-medium capitalize">
                        <span
                          className={
                            note.status === 'approved'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : note.status === 'rejected'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {note.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                        {note.downloadCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => onPreview(note)}
                          className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNote(note);
                            setEditTitle(note.title);
                            setEditType(note.resourceType);
                          }}
                          className="text-xs text-slate-600 dark:text-slate-300 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteNoteAdmin(note);
                            notify('Note deleted.');
                          }}
                          className="text-xs text-red-600 dark:text-red-400 hover:underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {editingNote && (
            <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 p-5 space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Edit note metadata</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="h-10 sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                />
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as ResourceType)}
                  className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                >
                  {RESOURCE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await updateNoteAdmin(editingNote.id, { title: editTitle.trim(), resourceType: editType });
                    setEditingNote(null);
                    notify('Updated note details.');
                  }}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Save changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Curriculum Manager */}
      {tab === 'curriculum' && (
        <div className="mt-8 space-y-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Add Degree */}
            <form onSubmit={(e) => void handleAddDegree(e)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Add Degree Program
              </h2>
              <input
                type="text"
                required
                placeholder="Code (e.g., BSAI)"
                value={degCode}
                onChange={(e) => setDegCode(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Full name"
                value={degName}
                onChange={(e) => setDegName(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
              <input
                type="text"
                placeholder="Short description"
                value={degDesc}
                onChange={(e) => setDegDesc(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Create degree (8 semesters)
              </button>
            </form>

            {/* Add Subject */}
            <form onSubmit={(e) => void handleAddSubject(e)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Add Subject (Semesters 1–8)
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={subDegreeId}
                  onChange={(e) => setSubDegreeId(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
                >
                  {degrees.map((d) => (
                    <option key={d.id} value={d.id}>{d.code}</option>
                  ))}
                </select>
                <select
                  value={subSem}
                  onChange={(e) => setSubSem(Number(e.target.value))}
                  className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>Semester {n}</option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Subject name (e.g., Operating Systems)"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Code (CS-301)"
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={subCredits}
                  onChange={(e) => setSubCredits(Number(e.target.value))}
                  className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Add subject
              </button>
            </form>

            {/* Add Chapter */}
            <form onSubmit={(e) => void handleAddChapter(e)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Add Chapter / Module
              </h2>
              <select
                value={chSubjectId}
                onChange={(e) => setChSubjectId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.degreeCode} S{s.semesterNumber} — {s.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={50}
                value={chNum}
                onChange={(e) => setChNum(Number(e.target.value))}
                placeholder="Chapter number"
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Chapter title"
                value={chTitle}
                onChange={(e) => setChTitle(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Add chapter
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Active Degrees ({degrees.length})
              </h3>
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {degrees.map((d) => (
                  <li key={d.id} className="flex items-center justify-between py-2.5">
                    <span>
                      <strong className="font-mono text-xs mr-2">{d.code}</strong>
                      {d.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteDegreeAdmin(d.id)}
                      aria-label={`Delete ${d.name}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 max-h-96 overflow-y-auto">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Subjects ({subjects.length})
              </h3>
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {subjects.map((s) => (
                  <li key={s.id} className="flex items-center justify-between py-2.5 gap-2">
                    <span className="truncate">
                      <span className="font-mono text-blue-700 dark:text-blue-400 mr-2">
                        {s.degreeCode} S{s.semesterNumber}
                      </span>
                      <span className="text-slate-900 dark:text-slate-100">{s.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteSubjectAdmin(s.id)}
                      aria-label={`Delete ${s.name}`}
                      className="text-slate-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {chapters.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 max-h-72 overflow-y-auto">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Chapters ({chapters.length})
              </h3>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                {chapters.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="truncate text-slate-700 dark:text-slate-300">{c.title}</span>
                    <button
                      type="button"
                      onClick={() => void deleteChapterAdmin(c.id)}
                      aria-label={`Delete ${c.title}`}
                      className="text-slate-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {profilesAdmin.map((p) => (
                <tr key={p.uid}>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{p.displayName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{p.email}</td>
                  <td className="px-4 py-3 text-xs font-medium capitalize text-indigo-700 dark:text-indigo-400">{p.role}</td>
                  <td className="px-4 py-3 text-right">
                    {p.uid !== user.uid && (
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleUserAdminRole(p, p.role !== 'admin');
                          notify(p.role === 'admin' ? 'Removed admin access.' : 'Granted admin access.');
                        }}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {p.role === 'admin' ? 'Demote to Student' : 'Grant Admin'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Reports & Messages */}
      {tab === 'reports' && (
        <div className="mt-8 space-y-10">
          <section>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Reported Content ({reportsAdmin.length})
            </h2>
            {reportsAdmin.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No content reports submitted.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {reportsAdmin.map((rep) => (
                  <div
                    key={rep.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-xs font-medium text-red-700 dark:text-red-400">
                        {rep.reason} · Status: {rep.status}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{rep.noteTitle}</p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{rep.details}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={rep.status}
                        onChange={async (e) => {
                          await updateReportStatusAdmin(rep.id, e.target.value as ReportStatus);
                          notify('Report status updated.');
                        }}
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                      >
                        <option value="open">Open</option>
                        <option value="reviewing">Reviewing</option>
                        <option value="resolved">Resolved</option>
                        <option value="dismissed">Dismissed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void deleteReportAdmin(rep.id)}
                        className="text-slate-400 hover:text-red-600"
                        aria-label="Delete report"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Contact Messages ({contactMessagesAdmin.length})
            </h2>
            {contactMessagesAdmin.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No contact inquiries yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {contactMessagesAdmin.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {msg.subject}
                      </p>
                      <select
                        value={msg.status}
                        onChange={(e) =>
                          void updateContactStatusAdmin(
                            msg.id,
                            e.target.value as 'new' | 'replied' | 'archived'
                          )
                        }
                        className="h-7 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                      >
                        <option value="new">New</option>
                        <option value="replied">Replied</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {msg.name} · {msg.email} · {formatDate(msg.createdAtMs)}
                    </p>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{msg.message}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

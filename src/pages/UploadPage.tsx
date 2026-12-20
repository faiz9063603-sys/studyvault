import { useMemo, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, FileText, Upload, AlertCircle, Lock } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import type { FileFormat, NoteResource, ResourceType } from '../lib/types';
import {
  computeSha256Hex,
  formatBytes,
  LIMITS,
  RESOURCE_TYPES,
  validateUploadFile,
} from '../lib/validation';

interface UploadPageProps {
  onPreview: (note: NoteResource) => void;
  onDownload: (note: NoteResource) => void;
}

export function UploadPage({ onPreview, onDownload }: UploadPageProps) {
  const { user, isAdmin, openAuthModal, getIdToken } = useAuth();
  const {
    degrees,
    subjects,
    chapters,
    myUploads,
    checkDuplicateHash,
    createNoteSubmission,
  } = useData();

  const [tab, setTab] = useState<'submit' | 'mine'>('submit');
  const [degreeId, setDegreeId] = useState(degrees[0]?.id || 'deg-bscs');
  const [semesterNumber, setSemesterNumber] = useState(1);
  const [subjectId, setSubjectId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [customChapter, setCustomChapter] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('PDF Notes');
  const [tagsInput, setTagsInput] = useState('');
  const [university, setUniversity] = useState('');
  const [publishNow, setPublishNow] = useState(isAdmin);
  const [file, setFile] = useState<File | null>(null);
  const [fileHash, setFileHash] = useState('');
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => s.degreeId === degreeId && s.semesterNumber === semesterNumber);
  }, [subjects, degreeId, semesterNumber]);

  const activeSubjectId = filteredSubjects.some((s) => s.id === subjectId)
    ? subjectId
    : filteredSubjects[0]?.id || '';

  const filteredChapters = useMemo(() => {
    if (!activeSubjectId) return [];
    return chapters.filter((c) => c.subjectId === activeSubjectId);
  }, [chapters, activeSubjectId]);

  const handleFileChange = async (selected: File | null) => {
    setError('');
    setSuccessMsg('');
    setIsDuplicate(false);
    setFileHash('');
    if (!selected) {
      setFile(null);
      return;
    }
    const validationError = validateUploadFile(selected);
    if (validationError) {
      setError(validationError);
      setFile(null);
      return;
    }
    setFile(selected);
    try {
      const hash = await computeSha256Hex(selected);
      setFileHash(hash);
      if (checkDuplicateHash(hash)) {
        setIsDuplicate(true);
      }
    } catch {
      // Non-blocking
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal();
      return;
    }
    setError('');
    setSuccessMsg('');

    if (!activeSubjectId) {
      setError('No subject is configured for this semester yet. Choose another semester or ask an administrator to add the subject.');
      return;
    }
    if (title.trim().length < LIMITS.MIN_NOTE_TITLE) {
      setError(`Title must be at least ${LIMITS.MIN_NOTE_TITLE} characters.`);
      return;
    }
    if (description.trim().length < LIMITS.MIN_NOTE_DESC) {
      setError(`Description must be at least ${LIMITS.MIN_NOTE_DESC} characters.`);
      return;
    }
    if (!file) {
      setError('Please select a PDF, DOCX, or PPTX file to upload.');
      return;
    }
    if (isDuplicate) {
      setError('This exact file appears to have already been uploaded. Please check the library first.');
      return;
    }

    const chosenChapterTitle =
      customChapter.trim() ||
      filteredChapters.find((c) => c.id === chapterId)?.title ||
      'General Notes';

    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Could not verify your session. Please sign in again.');
      }

      const formData = new FormData();
      formData.append('file', file);

      const uploadResp = await fetch('/api/files/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const uploadJson = (await uploadResp.json()) as {
        error?: string;
        originalName?: string;
        fileFormat?: FileFormat;
        fileSizeBytes?: number;
        fileHash?: string;
        fileUrl?: string;
      };

      if (!uploadResp.ok || !uploadJson.fileUrl) {
        throw new Error(uploadJson.error || 'File upload failed. Please try again.');
      }

      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, LIMITS.MAX_TAGS);

      const created = await createNoteSubmission({
        title: title.trim(),
        description: description.trim(),
        degreeId,
        semesterNumber,
        subjectId: activeSubjectId,
        chapterId: customChapter.trim() ? '' : chapterId,
        chapterTitle: chosenChapterTitle,
        resourceType,
        fileFormat: uploadJson.fileFormat || 'PDF',
        fileName: uploadJson.originalName || file.name,
        fileUrl: uploadJson.fileUrl,
        fileSizeBytes: uploadJson.fileSizeBytes || file.size,
        fileHash: uploadJson.fileHash || fileHash,
        tags,
        university: university.trim(),
        status: isAdmin && publishNow ? 'approved' : 'pending',
      });

      setSuccessMsg(
        created.status === 'approved'
          ? 'Your resource has been published directly to the StudyVault library.'
          : 'Submitted successfully. Your upload is now in Pending status and will appear publicly once approved by an administrator.'
      );
      setTitle('');
      setDescription('');
      setCustomChapter('');
      setTagsInput('');
      setFile(null);
      setFileHash('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete upload.');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = myUploads.filter((u) => u.status === 'pending').length;
  const approvedCount = myUploads.filter((u) => u.status === 'approved').length;

  return (
    <div className="mx-auto max-w-[1000px] px-4 sm:px-6 py-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Share Study Materials
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Upload PDF, DOCX, or PPTX resources (up to 15 MB). Every student submission starts as Pending for quality review.
          </p>
        </div>

        {/* Segmented tabs */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 self-start">
          <button
            type="button"
            onClick={() => setTab('submit')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'submit'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Upload Notes
          </button>
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'mine'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            My Uploads ({myUploads.length})
          </button>
        </div>
      </div>

      {!user && (
        <div className="mt-8 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Sign in to submit study notes
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Student accounts let you upload resources, prevent duplicate files, and track pending vs. approved status.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openAuthModal}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            Sign in / Sign up
          </button>
        </div>
      )}

      {tab === 'submit' ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6"
        >
          {/* Academic placement */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Degree program
              </label>
              <select
                value={degreeId}
                onChange={(e) => {
                  setDegreeId(e.target.value);
                  setSubjectId('');
                  setChapterId('');
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {degrees.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Semester
              </label>
              <select
                value={semesterNumber}
                onChange={(e) => {
                  setSemesterNumber(Number(e.target.value));
                  setSubjectId('');
                  setChapterId('');
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    Semester {n}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Subject
              </label>
              <select
                value={activeSubjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setChapterId('');
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {filteredSubjects.length === 0 ? (
                  <option value="">No subjects added yet</option>
                ) : (
                  filteredSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Existing chapter (optional)
              </label>
              <select
                value={chapterId}
                disabled={filteredChapters.length === 0}
                onChange={(e) => setChapterId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:border-blue-600 focus:outline-none"
              >
                <option value="">Select chapter…</option>
                {filteredChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Or type chapter / topic name
              </label>
              <input
                type="text"
                maxLength={LIMITS.MAX_CHAPTER_TITLE}
                value={customChapter}
                onChange={(e) => setCustomChapter(e.target.value)}
                placeholder="e.g., Chapter 4: Binary Trees"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Resource title
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.MAX_NOTE_TITLE}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Complete Midterm Review – Normalization & SQL Joins"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category / Type
              </label>
              <select
                value={resourceType}
                onChange={(e) => setResourceType(e.target.value as ResourceType)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {RESOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={3}
              required
              maxLength={LIMITS.MAX_NOTE_DESC}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize what topics, solved problems, or exam questions are covered in this document…"
              className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Tags (comma-separated, optional)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Midterm, Solved, SQL, Diagrams"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                University (optional)
              </label>
              <input
                type="text"
                maxLength={160}
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="e.g., General / Your University Name"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* File picker */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Document file (PDF, DOCX, PPTX · Max 15 MB)
            </label>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0] || null;
                void handleFileChange(dropped);
              }}
              className="mt-1.5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/60 p-7 text-center transition-colors hover:border-blue-400 dark:hover:border-blue-600"
            >
              {file ? (
                <div className="flex flex-col items-center gap-2">
                  <FileText className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{file.name}</p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {formatBytes(file.size)}
                    {isDuplicate ? ' · Duplicate detected' : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setFileHash('');
                      setIsDuplicate(false);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="mt-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                  >
                    Remove file
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="h-7 w-7 text-slate-400" />
                  <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                    Drag and drop your PDF here, or choose a file
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Verified automatically for file signature, size limit, and duplicate content.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Select document
                  </button>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0] || null)}
              />
            </div>
          </div>

          {isAdmin && (
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Publish immediately as Approved (Administrator privilege)
            </label>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAdmin && publishNow
                ? 'This file will be immediately visible in the public catalog.'
                : 'New student uploads start with Pending status until approved.'}
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? 'Uploading & verifying…' : user ? 'Submit notes' : 'Sign in to upload'}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-8 space-y-6">
          <div className="grid grid-cols-3 gap-4 border-y border-slate-200 dark:border-slate-800 py-5">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Total submitted</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {myUploads.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Pending review</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                {pendingCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Approved &amp; live</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                {approvedCount}
              </p>
            </div>
          </div>

          {myUploads.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                You have not uploaded any notes yet
              </p>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Switch to Upload Notes to submit your first PDF and track its approval status here.
              </p>
              <button
                type="button"
                onClick={() => setTab('submit')}
                className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Upload first note
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {myUploads.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  showStatus
                  onPreview={onPreview}
                  onDownload={onDownload}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

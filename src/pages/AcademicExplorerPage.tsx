import { useMemo, useState } from 'react';
import { ChevronRight, Plus, Upload } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import type { NoteResource } from '../lib/types';

interface AcademicExplorerPageProps {
  selectedDegreeCode?: string;
  selectedSemester?: number;
  onNavigate: (path: string) => void;
  onPreview: (note: NoteResource) => void;
  onDownload: (note: NoteResource) => void;
}

export function AcademicExplorerPage({
  selectedDegreeCode,
  selectedSemester,
  onNavigate,
  onPreview,
  onDownload,
}: AcademicExplorerPageProps) {
  const { degrees, semesters, subjects, chapters, publicNotes } = useData();
  const { isAdmin } = useAuth();

  const activeDegree = useMemo(() => {
    if (selectedDegreeCode) {
      return (
        degrees.find((d) => d.code.toLowerCase() === selectedDegreeCode.toLowerCase()) ||
        degrees[0]
      );
    }
    return degrees[0];
  }, [degrees, selectedDegreeCode]);

  const [activeSem, setActiveSem] = useState<number>(selectedSemester || 1);
  const [activeSubjectId, setActiveSubjectId] = useState<string>('');

  const degreeSemesters = useMemo(() => {
    if (!activeDegree) return [];
    const existing = semesters
      .filter((s) => s.degreeId === activeDegree.id)
      .sort((a, b) => a.number - b.number);
    if (existing.length > 0) return existing;
    return Array.from({ length: activeDegree.semestersCount || 8 }, (_, idx) => ({
      id: `${activeDegree.id}-sem-${idx + 1}`,
      degreeId: activeDegree.id,
      number: idx + 1,
      title: `Semester ${idx + 1}`,
      focus: 'Customizable university syllabus and subjects.',
    }));
  }, [activeDegree, semesters]);

  const currentSemNumber = degreeSemesters.some((s) => s.number === activeSem)
    ? activeSem
    : selectedSemester || 1;

  const semSubjects = useMemo(() => {
    if (!activeDegree) return [];
    return subjects.filter(
      (s) => s.degreeId === activeDegree.id && s.semesterNumber === currentSemNumber
    );
  }, [subjects, activeDegree, currentSemNumber]);

  const selectedSubject = useMemo(() => {
    if (activeSubjectId && semSubjects.some((s) => s.id === activeSubjectId)) {
      return semSubjects.find((s) => s.id === activeSubjectId) || null;
    }
    return null;
  }, [activeSubjectId, semSubjects]);

  const subjectChapters = useMemo(() => {
    if (!selectedSubject) return [];
    return chapters
      .filter((c) => c.subjectId === selectedSubject.id)
      .sort((a, b) => a.number - b.number);
  }, [chapters, selectedSubject]);

  const filteredNotes = useMemo(() => {
    if (!activeDegree) return [];
    return publicNotes.filter((n) => {
      if (n.degreeId !== activeDegree.id) return false;
      if (n.semesterNumber !== currentSemNumber) return false;
      if (selectedSubject && n.subjectId !== selectedSubject.id) return false;
      return true;
    });
  }, [publicNotes, activeDegree, currentSemNumber, selectedSubject]);

  if (!activeDegree) return null;

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <button type="button" onClick={() => onNavigate('/')} className="hover:text-blue-600 dark:hover:text-blue-400">
          Home
        </button>
        <ChevronRight className="h-3.5 w-3.5" />
        <button type="button" onClick={() => onNavigate('/degrees')} className="hover:text-blue-600 dark:hover:text-blue-400">
          Degrees
        </button>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-slate-900 dark:text-white">{activeDegree.code}</span>
        <ChevronRight className="h-3.5 w-3.5" />
        <span>Semester {currentSemNumber}</span>
        {selectedSubject && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="text-blue-700 dark:text-blue-400">{selectedSubject.name}</span>
          </>
        )}
      </nav>

      {/* Degree Selector Tabs */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {activeDegree.name}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            {activeDegree.description}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/upload')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" />
            Upload notes
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Manage subjects
            </button>
          )}
        </div>
      </div>

      {/* Program Switcher */}
      <div className="mt-7 flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-px">
        {degrees.map((deg) => {
          const active = deg.id === activeDegree.id;
          return (
            <button
              key={deg.id}
              type="button"
              onClick={() => {
                setActiveSubjectId('');
                onNavigate(`/degrees/${deg.code.toLowerCase()}`);
              }}
              className={`border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {deg.code}
            </button>
          );
        })}
      </div>

      {/* Semesters 1-8 Segmented Selector */}
      <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {degreeSemesters.map((sem) => {
          const active = sem.number === currentSemNumber;
          return (
            <button
              key={sem.id}
              type="button"
              onClick={() => {
                setActiveSem(sem.number);
                setActiveSubjectId('');
              }}
              className={`rounded-lg border px-2 py-2.5 text-center text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-700'
              }`}
            >
              Sem {sem.number}
            </button>
          );
        })}
      </div>

      {/* Main Split: Subjects Sidebar + Chapters & Notes */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Semester {currentSemNumber} Subjects
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {semSubjects.length}
            </span>
          </div>

          {semSubjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-sm text-slate-600 dark:text-slate-400">
              <p>
                No subjects configured yet for {activeDegree.code} Semester {currentSemNumber}.
              </p>
              <p className="mt-2 text-xs">
                University syllabi vary—administrators can add custom subjects dynamically inside the Admin Dashboard.
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add subject in Admin
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setActiveSubjectId('')}
                className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                  !selectedSubject
                    ? 'border-blue-600 bg-blue-50/70 text-blue-900 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-100'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-700'
                }`}
              >
                <p className="text-sm font-semibold">All Semester {currentSemNumber} Subjects</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {publicNotes.filter((n) => n.degreeId === activeDegree.id && n.semesterNumber === currentSemNumber).length} notes available
                </p>
              </button>

              {semSubjects.map((sub) => {
                const count = publicNotes.filter((n) => n.subjectId === sub.id).length;
                const active = selectedSubject?.id === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubjectId(sub.id)}
                    className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 text-blue-900 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-100'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-700'
                    }`}
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {sub.code || activeDegree.code} · {sub.creditHours || 3} Cr
                    </p>
                    <p className="mt-0.5 text-sm font-semibold">{sub.name}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {count} {count === 1 ? 'resource' : 'resources'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section className="lg:col-span-8 space-y-6">
          {selectedSubject && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5">
              <p className="text-xs font-mono text-indigo-700 dark:text-indigo-400">
                {selectedSubject.code || activeDegree.code} · Semester {currentSemNumber}
              </p>
              <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
                {selectedSubject.name}
              </h2>
              {selectedSubject.description && (
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {selectedSubject.description}
                </p>
              )}

              {subjectChapters.length > 0 && (
                <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Chapters &amp; Topics
                  </p>
                  <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs text-slate-600 dark:text-slate-400">
                    {subjectChapters.map((ch) => (
                      <li key={ch.id} className="truncate">
                        {ch.title}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {selectedSubject ? `Notes for ${selectedSubject.name}` : `All Notes — Semester ${currentSemNumber}`}
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {filteredNotes.length} {filteredNotes.length === 1 ? 'note' : 'notes'}
            </span>
          </div>

          {filteredNotes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                No approved notes uploaded here yet
              </p>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Be the first student to contribute study notes, assignments, or past papers for this section.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/upload')}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Upload className="h-4 w-4" />
                Submit notes
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredNotes.map((note) => (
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
    </div>
  );
}

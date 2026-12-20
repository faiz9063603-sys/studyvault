import { useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, Search, Upload } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { useData } from '../context/DataContext';
import type { NoteResource } from '../lib/types';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onPreview: (note: NoteResource) => void;
  onDownload: (note: NoteResource) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_study_library_1797760371118.jpg';

export function HomePage({ onNavigate, onPreview, onDownload }: HomePageProps) {
  const { degrees, subjects, publicNotes } = useData();
  const [query, setQuery] = useState('');
  const [heroImgError, setHeroImgError] = useState(false);

  const totalDownloads = publicNotes.reduce((sum, n) => sum + n.downloadCount, 0);
  const recentNotes = publicNotes.slice(0, 6);

  const popularSubjects = [...subjects]
    .map((sub) => ({
      ...sub,
      noteCount: publicNotes.filter((n) => n.subjectId === sub.id).length,
      downloads: publicNotes
        .filter((n) => n.subjectId === sub.id)
        .reduce((acc, n) => acc + n.downloadCount, 0),
    }))
    .sort((a, b) => b.downloads - a.downloads || b.noteCount - a.noteCount)
    .slice(0, 8);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    onNavigate(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : '/browse');
  };

  return (
    <div className="bg-white dark:bg-slate-950">
      {/* Hero Section */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 pb-10 lg:pt-16 lg:pb-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-indigo-700 dark:text-indigo-400">
              Your Complete Study Library – Learn, Share, Grow
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl leading-[1.1]">
              Find Every Note You Need
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Browse semester-wise PDF notes, handwritten guides, past papers, assignments, solved exercises, and MCQs organized cleanly across BSCS, BSIT, Software Engineering, CS, and BBA.
            </p>

            {/* Search bar */}
            <form onSubmit={handleSearch} className="mt-7 flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search notes, subjects, semesters, or topics…"
                  aria-label="Search study notes"
                  className="h-12 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <button
                type="submit"
                className="h-12 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                Search library
              </button>
            </form>

            {/* Quick subject shortcuts */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>Popular searches:</span>
              {['Data Structures', 'Database Systems', 'OOP', 'Calculus', 'Past Papers'].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => onNavigate(`/browse?q=${encodeURIComponent(term)}`)}
                  className="font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 underline-offset-4 hover:underline"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-64 sm:h-80 lg:h-full w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/50">
              {!heroImgError ? (
                <img
                  src={HERO_IMAGE}
                  alt="University student studying organized notebooks in a bright modern library"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
                  <BookOpen className="h-10 w-10 text-blue-600 dark:text-blue-400" />
                  <p className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                    StudyVault Library
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip */}
        <dl className="mt-10 grid grid-cols-2 gap-6 border-y border-slate-200 dark:border-slate-800 py-6 sm:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Approved resources</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {publicNotes.length.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Degree programs</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {degrees.length.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Semesters covered</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              1–8
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Total downloads</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {totalDownloads.toLocaleString()}
            </dd>
          </div>
        </dl>
      </section>

      {/* Popular Degrees */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Popular Degrees
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Each program is organized into eight customizable semesters from fundamentals to capstone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/degrees')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            View all programs
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {degrees.slice(0, 4).map((degree) => {
            const subCount = subjects.filter((s) => s.degreeId === degree.id).length;
            const noteCount = publicNotes.filter((n) => n.degreeId === degree.id).length;
            return (
              <button
                key={degree.id}
                type="button"
                onClick={() => onNavigate(`/degrees/${degree.code.toLowerCase()}`)}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-left transition-colors hover:border-blue-300 dark:hover:border-blue-700"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-slate-800 dark:to-indigo-950/60">
                  {degree.imageUrl ? (
                    <img
                      src={degree.imageUrl}
                      alt={`${degree.name} study materials`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <span className="font-display text-2xl font-bold text-blue-600/40 dark:text-blue-400/40">
                        {degree.code}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
                    {degree.code} · {degree.semestersCount} Semesters
                  </p>
                  <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    {degree.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {degree.description}
                  </p>
                  <p className="mt-auto pt-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {subCount} subjects · {noteCount} notes
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Semesters 1 to 8 */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 py-14">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Browse Semesters 1 to 8
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Jump directly into your current term across all supported university programs.
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
              const count = publicNotes.filter((n) => n.semesterNumber === sem).length;
              const subCount = subjects.filter((s) => s.semesterNumber === sem).length;
              return (
                <button
                  key={sem}
                  type="button"
                  onClick={() => onNavigate(`/browse?semester=${sem}`)}
                  className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-left transition-colors hover:border-blue-400 dark:hover:border-blue-600"
                >
                  <p className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400 tabular-nums">
                    0{sem}
                  </p>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    Semester {sem}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {subCount} subjects · {count} notes
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recently Uploaded Notes */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-14">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Recently Uploaded Notes
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Latest approved lecture guides, solved exercises, MCQs, and past papers ready to read or download.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/browse?sort=latest')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            Browse full catalog
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {recentNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onPreview={onPreview}
              onDownload={onDownload}
            />
          ))}
        </div>
      </section>

      {/* Popular Subjects */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pb-14">
        <div className="border-t border-slate-200 dark:border-slate-800 pt-14">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Popular Subjects
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Most-downloaded courses across BSCS, BSIT, Software Engineering, and BBA.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {popularSubjects.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() =>
                  onNavigate(
                    `/browse?degree=${encodeURIComponent(sub.degreeCode)}&semester=${sub.semesterNumber}&subject=${encodeURIComponent(sub.id)}`
                  )
                }
                className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 font-mono">
                  {sub.degreeCode} · Sem {sub.semesterNumber}
                  {sub.code ? ` · ${sub.code}` : ''}
                </p>
                <h3 className="mt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {sub.name}
                </h3>
                <p className="mt-2 text-xs text-blue-700 dark:text-blue-400 font-mono tabular-nums">
                  {sub.noteCount} {sub.noteCount === 1 ? 'resource' : 'resources'}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Upload CTA */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pb-8">
        <div className="flex flex-col gap-6 rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-gradient-to-br from-blue-50 via-white to-indigo-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40 p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Upload Your Notes &amp; Help Fellow Students
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Share your lecture summaries, handwritten notes, assignments, or solved past papers. Every student submission starts in pending review to keep the library accurate and trustworthy.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/upload')}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4" />
              Upload Notes
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/degrees/bscs')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Explore BSCS
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

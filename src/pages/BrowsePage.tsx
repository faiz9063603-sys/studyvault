import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { NoteCard } from '../components/NoteCard';
import { useData } from '../context/DataContext';
import type { NoteResource, ResourceType, SortOption } from '../lib/types';
import { RESOURCE_TYPES } from '../lib/validation';

interface BrowsePageProps {
  searchParams: URLSearchParams;
  onNavigate: (path: string) => void;
  onPreview: (note: NoteResource) => void;
  onDownload: (note: NoteResource) => void;
}

export function BrowsePage({ searchParams, onNavigate, onPreview, onDownload }: BrowsePageProps) {
  const { degrees, subjects, chapters, publicNotes } = useData();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [degreeFilter, setDegreeFilter] = useState(searchParams.get('degree') || '');
  const [semesterFilter, setSemesterFilter] = useState(searchParams.get('semester') || '');
  const [subjectFilter, setSubjectFilter] = useState(searchParams.get('subject') || '');
  const [chapterFilter, setChapterFilter] = useState(searchParams.get('chapter') || '');
  const [typeFilter, setTypeFilter] = useState<ResourceType | ''>(
    (searchParams.get('type') as ResourceType) || ''
  );
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d' | '90d'>('all');
  const [sortBy, setSortBy] = useState<SortOption>(
    (searchParams.get('sort') as SortOption) || 'latest'
  );

  // Sync incoming URL params when navigating from another page
  useEffect(() => {
    setQuery(searchParams.get('q') || '');
    setDegreeFilter(searchParams.get('degree') || '');
    setSemesterFilter(searchParams.get('semester') || '');
    setSubjectFilter(searchParams.get('subject') || '');
    setChapterFilter(searchParams.get('chapter') || '');
    const t = searchParams.get('type');
    if (t) setTypeFilter(t as ResourceType);
    const s = searchParams.get('sort');
    if (s === 'latest' || s === 'popular' || s === 'az') setSortBy(s);
    const noteParam = searchParams.get('note');
    if (noteParam) {
      const target = publicNotes.find((n) => n.slug === noteParam || n.id === noteParam);
      if (target) onPreview(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const availableSubjects = useMemo(() => {
    return subjects.filter((s) => {
      if (degreeFilter && s.degreeCode.toLowerCase() !== degreeFilter.toLowerCase()) return false;
      if (semesterFilter && String(s.semesterNumber) !== semesterFilter) return false;
      return true;
    });
  }, [subjects, degreeFilter, semesterFilter]);

  const availableChapters = useMemo(() => {
    if (!subjectFilter) return [];
    return chapters.filter((c) => c.subjectId === subjectFilter);
  }, [chapters, subjectFilter]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    const dayMs = 86400_000;

    const result = publicNotes.filter((note) => {
      if (degreeFilter && note.degreeCode.toLowerCase() !== degreeFilter.toLowerCase()) return false;
      if (semesterFilter && String(note.semesterNumber) !== semesterFilter) return false;
      if (subjectFilter && note.subjectId !== subjectFilter) return false;
      if (chapterFilter && note.chapterId !== chapterFilter && note.chapterTitle !== chapterFilter) return false;
      if (typeFilter && note.resourceType !== typeFilter) return false;

      if (dateFilter === '7d' && now - note.createdAtMs > 7 * dayMs) return false;
      if (dateFilter === '30d' && now - note.createdAtMs > 30 * dayMs) return false;
      if (dateFilter === '90d' && now - note.createdAtMs > 90 * dayMs) return false;

      if (q) {
        const haystack = [
          note.title,
          note.description,
          note.degreeCode,
          `semester ${note.semesterNumber}`,
          note.subjectName,
          note.chapterTitle,
          note.resourceType,
          note.contributorName,
          ...(note.tags || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'popular') {
      return [...result].sort((a, b) => b.downloadCount - a.downloadCount);
    }
    if (sortBy === 'az') {
      return [...result].sort((a, b) => a.title.localeCompare(b.title));
    }
    return [...result].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [publicNotes, query, degreeFilter, semesterFilter, subjectFilter, chapterFilter, typeFilter, dateFilter, sortBy]);

  const hasFilters = Boolean(
    query || degreeFilter || semesterFilter || subjectFilter || chapterFilter || typeFilter || dateFilter !== 'all'
  );

  const resetFilters = () => {
    setQuery('');
    setDegreeFilter('');
    setSemesterFilter('');
    setSubjectFilter('');
    setChapterFilter('');
    setTypeFilter('');
    setDateFilter('all');
    setSortBy('latest');
    onNavigate('/browse');
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Explore Study Notes
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Filter approved notes by degree, semester, subject, chapter, resource type, and upload date.
          </p>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {filteredNotes.length} {filteredNotes.length === 1 ? 'result' : 'results'}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="mt-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, subjects, topics, tags…"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by degree"
            value={degreeFilter}
            onChange={(e) => {
              setDegreeFilter(e.target.value);
              setSubjectFilter('');
              setChapterFilter('');
            }}
            className="h-10 md:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Degrees</option>
            {degrees.map((d) => (
              <option key={d.id} value={d.code}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by semester"
            value={semesterFilter}
            onChange={(e) => {
              setSemesterFilter(e.target.value);
              setSubjectFilter('');
              setChapterFilter('');
            }}
            className="h-10 md:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Semesters (1–8)</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={String(n)}>
                Semester {n}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setChapterFilter('');
            }}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Subjects</option>
            {availableSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.degreeCode} S{s.semesterNumber})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by chapter"
            value={chapterFilter}
            disabled={!subjectFilter || availableChapters.length === 0}
            onChange={(e) => setChapterFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Chapters</option>
            {availableChapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by resource type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as ResourceType | '')}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Resource Types</option>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by upload date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as 'all' | '7d' | '30d' | '90d')}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">Any Upload Date</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>

          <select
            aria-label="Sort results"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
          >
            <option value="latest">Sort: Latest uploads</option>
            <option value="popular">Sort: Most downloaded</option>
            <option value="az">Sort: A to Z</option>
          </select>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Results Grid */}
      {filteredNotes.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No notes match your current filters
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Try clearing a filter, searching another keyword, or upload notes for this subject.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Reset filters
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/upload')}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Upload notes
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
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
    </div>
  );
}

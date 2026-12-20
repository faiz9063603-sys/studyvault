import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { PdfViewerModal } from './components/PdfViewerModal';
import { ReportModal } from './components/ReportModal';
import { AuthProvider } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import { ThemeProvider } from './context/ThemeContext';
import { AcademicExplorerPage } from './pages/AcademicExplorerPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { BrowsePage } from './pages/BrowsePage';
import { HomePage } from './pages/HomePage';
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from './pages/InfoPages';
import { UploadPage } from './pages/UploadPage';
import type { NoteResource } from './lib/types';
import { isSafeHttpOrRelativeUrl } from './lib/validation';

function StudyVaultShell() {
  const { recordDownload } = useData();
  const [locationUrl, setLocationUrl] = useState(
    () => `${window.location.pathname}${window.location.search}`
  );
  const [previewNote, setPreviewNote] = useState<NoteResource | null>(null);
  const [reportNote, setReportNote] = useState<NoteResource | null>(null);

  useEffect(() => {
    const onPop = () => {
      setLocationUrl(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    window.history.pushState({}, '', normalized);
    setLocationUrl(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const { pathname, searchParams } = useMemo(() => {
    const [rawPath, rawQuery] = locationUrl.split('?');
    return {
      pathname: rawPath || '/',
      searchParams: new URLSearchParams(rawQuery || ''),
    };
  }, [locationUrl]);

  // Keep page <title> aligned with route for SEO
  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'StudyVault – Your Complete Student Notes Library',
      '/browse': 'Explore Notes – StudyVault',
      '/degrees': 'Degrees & Semesters – StudyVault',
      '/upload': 'Upload Your Notes – StudyVault',
      '/library': 'My Saved Library – StudyVault',
      '/admin': 'Admin Dashboard – StudyVault',
      '/about': 'About – StudyVault',
      '/contact': 'Contact – StudyVault',
      '/privacy': 'Privacy Policy – StudyVault',
      '/terms': 'Terms of Service – StudyVault',
    };
    document.title = titles[pathname] || 'StudyVault – Your Complete Student Notes Library';
  }, [pathname]);

  const handleDownload = useCallback(
    (note: NoteResource) => {
      if (!isSafeHttpOrRelativeUrl(note.fileUrl)) return;
      void recordDownload(note);
      const separator = note.fileUrl.includes('?') ? '&' : '?';
      const downloadUrl = `${note.fileUrl}${separator}download=1&name=${encodeURIComponent(
        note.fileName || `${note.slug}.pdf`
      )}`;
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = note.fileName || `${note.slug}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    [recordDownload]
  );

  // Match /degrees/:code(/semester/:sem)
  const degreeMatch = pathname.match(/^\/degrees\/([^/]+)(?:\/semester\/(\d+))?\/?$/i);

  const renderPage = () => {
    if (pathname === '/' || pathname === '') {
      return (
        <HomePage
          onNavigate={navigate}
          onPreview={setPreviewNote}
          onDownload={handleDownload}
        />
      );
    }
    if (pathname === '/browse') {
      return (
        <BrowsePage
          searchParams={searchParams}
          onNavigate={navigate}
          onPreview={setPreviewNote}
          onDownload={handleDownload}
        />
      );
    }
    if (pathname === '/degrees') {
      return (
        <AcademicExplorerPage
          onNavigate={navigate}
          onPreview={setPreviewNote}
          onDownload={handleDownload}
        />
      );
    }
    if (degreeMatch) {
      return (
        <AcademicExplorerPage
          selectedDegreeCode={decodeURIComponent(degreeMatch[1])}
          selectedSemester={degreeMatch[2] ? Number(degreeMatch[2]) : undefined}
          onNavigate={navigate}
          onPreview={setPreviewNote}
          onDownload={handleDownload}
        />
      );
    }
    if (pathname === '/upload') {
      return <UploadPage onPreview={setPreviewNote} onDownload={handleDownload} />;
    }
    if (pathname === '/library') {
      return (
        <BookmarksPage
          onNavigate={navigate}
          onPreview={setPreviewNote}
          onDownload={handleDownload}
        />
      );
    }
    if (pathname === '/admin') {
      return <AdminDashboardPage onNavigate={navigate} onPreview={setPreviewNote} />;
    }
    if (pathname === '/about') {
      return <AboutPage onNavigate={navigate} />;
    }
    if (pathname === '/contact') {
      return <ContactPage />;
    }
    if (pathname === '/privacy') {
      return <PrivacyPage />;
    }
    if (pathname === '/terms') {
      return <TermsPage />;
    }
    return (
      <HomePage
        onNavigate={navigate}
        onPreview={setPreviewNote}
        onDownload={handleDownload}
      />
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header currentPath={pathname} onNavigate={navigate} />
      <main className="flex-1">{renderPage()}</main>
      <Footer onNavigate={navigate} />

      <AuthModal />
      <PdfViewerModal
        note={previewNote}
        onClose={() => setPreviewNote(null)}
        onDownload={handleDownload}
        onSelectRelated={setPreviewNote}
        onReport={(note) => setReportNote(note)}
      />
      <ReportModal note={reportNote} onClose={() => setReportNote(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <DataProvider>
            <StudyVaultShell />
          </DataProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

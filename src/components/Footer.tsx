interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Study<span className="text-blue-600 dark:text-blue-400">Vault</span>
            </button>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Your Complete Study Library – Learn, Share, Grow. Organized semester-by-semester across university programs.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Library
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => onNavigate('/browse')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Browse All Notes
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/degrees')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Degrees &amp; Semesters
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/upload')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Upload Your Notes
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/library')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Saved Bookmarks
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Programs
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => onNavigate('/degrees/bscs')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  BS Computer Science (BSCS)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/degrees/bsit')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  BS Information Technology (BSIT)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/degrees/se')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Software Engineering (SE)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/degrees/bba')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Business Administration (BBA)
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Platform
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => onNavigate('/about')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  About StudyVault
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/contact')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/privacy')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/terms')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-slate-200 dark:border-slate-800 pt-6 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500 dark:text-slate-400">
          <p>© {year} StudyVault. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <a href="/sitemap.xml" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Sitemap
            </a>
            <a href="/robots.txt" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Robots.txt
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

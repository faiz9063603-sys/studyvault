import { useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { LIMITS } from '../lib/validation';

export function AboutPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          About StudyVault
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          StudyVault was built with a simple mission: organize university study materials cleanly by Degree, Semester, Subject, and Chapter so students spend less time hunting for broken links and more time learning.
        </p>
      </div>

      <section className="border-t border-slate-200 dark:border-slate-800 pt-7 space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Moderated for Quality
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Every student-contributed PDF, DOCX, or PPTX resource starts with a Pending status. Before appearing publicly, submissions are validated for file format, size limits, duplicate content, and academic accuracy by administrators.
        </p>
      </section>

      <section className="border-t border-slate-200 dark:border-slate-800 pt-7 space-y-3">
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
          Built for Diverse Universities
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          No two universities share the exact same syllabus. Administrators can add new degree programs, tailor subjects from Semester 1 to Semester 8, and organize custom chapters at any time.
        </p>
      </section>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('/browse')}
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Explore Notes
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/contact')}
          className="rounded-lg border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Contact Us
        </button>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { submitContactMessage } = useData();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (message.trim().length < LIMITS.MIN_CONTACT_MESSAGE) {
      setError('Please enter a message of at least 10 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await submitContactMessage({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        Contact StudyVault
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Request a missing subject, ask about university syllabus customization, or report a copyright concern.
      </p>

      {sent ? (
        <div className="mt-8 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/40 p-6 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              Message received
            </p>
            <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
              Thank you for reaching out. Our administrators review incoming inquiries inside the dashboard.
            </p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="mt-4 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
            >
              Send another message
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Name</label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Email</label>
              <input
                type="email"
                required
                maxLength={200}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Subject</label>
            <input
              type="text"
              required
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Request to add BSCS Semester 5 subject"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Message</label>
            <textarea
              rows={5}
              required
              maxLength={LIMITS.MAX_CONTACT_MESSAGE}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Send message'}
          </button>
        </form>
      )}
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        Privacy Policy
      </h1>
      <p>
        StudyVault collects only the minimum information required to provide student accounts, bookmarks, note attribution, and moderation: your Google display name, email address, and profile avatar.
      </p>
      <p>
        Account emails are restricted strictly to the profile owner and authorized administrators. They are never sold, rented, or displayed publicly alongside uploaded study materials.
      </p>
      <p>
        Uploaded documents are checked for file integrity and duplicate hashes before being queued for administrator review. You may contact an administrator at any time to request removal of your profile or submissions.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        Terms of Service
      </h1>
      <p>
        By uploading study notes, assignments, solved exercises, or MCQs to StudyVault, you confirm that you created the material or hold permission to share it for educational purposes.
      </p>
      <p>
        Commercial textbooks, paywalled exam leaks, and copyrighted works uploaded without authorization are prohibited and may be removed promptly after review. Use the Report Issue action on any document viewer to notify administrators.
      </p>
      <p>
        StudyVault materials are provided strictly as supplemental study aids and do not replace official university lectures or faculty guidance.
      </p>
    </div>
  );
}

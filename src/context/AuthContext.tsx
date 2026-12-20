import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type { BookmarkItem, NoteResource, UserProfile } from '../lib/types';
import { LIMITS } from '../lib/validation';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  bookmarks: BookmarkItem[];
  isBookmarked: (noteId: string) => boolean;
  toggleBookmark: (note: NoteResource) => Promise<void>;
  recentlyViewedIds: string[];
  recordViewed: (noteId: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const GUEST_BOOKMARKS_KEY = 'studyvault_bookmarks';
const RECENT_VIEWED_KEY = 'studyvault_recent_viewed';

function readLocalList<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() =>
    readLocalList<BookmarkItem[]>(GUEST_BOOKMARKS_KEY, [])
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    readLocalList<string[]>(RECENT_VIEWED_KEY, [])
  );

  const syncUserProfile = useCallback(async (firebaseUser: User) => {
    const profilePath = `profiles/${firebaseUser.uid}`;
    try {
      const adminEmailMatch =
        firebaseUser.emailVerified &&
        (firebaseUser.email || '').toLowerCase() === LIMITS.ADMIN_EMAIL.toLowerCase();

      let adminGrantExists = false;
      if (!adminEmailMatch) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', firebaseUser.uid));
          adminGrantExists = adminDoc.exists();
        } catch {
          adminGrantExists = false;
        }
      }
      const userIsAdmin = adminEmailMatch || adminGrantExists;
      setIsAdmin(userIsAdmin);

      const profileRef = doc(db, 'profiles', firebaseUser.uid);
      const snap = await getDoc(profileRef);
      const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Student').slice(
        0,
        LIMITS.MAX_DISPLAY_NAME
      );
      const email = (firebaseUser.email || '').slice(0, LIMITS.MAX_EMAIL);

      if (!snap.exists()) {
        await setDoc(profileRef, {
          uid: firebaseUser.uid,
          displayName,
          email,
          photoUrl: firebaseUser.photoURL || '',
          role: userIsAdmin ? 'admin' : 'student',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile({
          uid: firebaseUser.uid,
          displayName,
          email,
          photoUrl: firebaseUser.photoURL || undefined,
          role: userIsAdmin ? 'admin' : 'student',
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        });
      } else {
        const data = snap.data();
        setProfile({
          uid: firebaseUser.uid,
          displayName: String(data.displayName || displayName),
          email: String(data.email || email),
          photoUrl: data.photoUrl ? String(data.photoUrl) : undefined,
          role: userIsAdmin ? 'admin' : data.role === 'admin' ? 'admin' : 'student',
          university: data.university ? String(data.university) : undefined,
          degreeCode: data.degreeCode ? String(data.degreeCode) : undefined,
          createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          updatedAtMs: data.updatedAt?.toMillis?.() ?? Date.now(),
        });
      }

      // Load user's saved bookmarks
      const bmSnap = await getDocs(
        collection(db, 'users', firebaseUser.uid, 'bookmarks')
      );
      const loaded: BookmarkItem[] = [];
      bmSnap.forEach((docSnap) => {
        const d = docSnap.data();
        loaded.push({
          noteId: String(d.noteId || docSnap.id),
          title: String(d.title || ''),
          degreeCode: d.degreeCode ? String(d.degreeCode) : undefined,
          semesterNumber: typeof d.semesterNumber === 'number' ? d.semesterNumber : undefined,
          subjectName: d.subjectName ? String(d.subjectName) : undefined,
          createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
        });
      });
      setBookmarks(loaded);
    } catch (error) {
      // Do not crash sign-in UI if transient network issue occurs; log structured error
      try {
        handleFirestoreError(error, OperationType.WRITE, profilePath);
      } catch {
        // Already logged
      }
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await syncUserProfile(nextUser);
      } else {
        setProfile(null);
        setIsAdmin(false);
        setBookmarks(readLocalList<BookmarkItem[]>(GUEST_BOOKMARKS_KEY, []));
      }
      setAuthReady(true);
    });
    return unsub;
  }, [syncUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
    setAuthModalOpen(false);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const isBookmarked = useCallback(
    (noteId: string) => bookmarks.some((b) => b.noteId === noteId),
    [bookmarks]
  );

  const toggleBookmark = useCallback(
    async (note: NoteResource) => {
      const exists = bookmarks.some((b) => b.noteId === note.id);
      if (user) {
        const ref = doc(db, 'users', user.uid, 'bookmarks', note.id);
        try {
          if (exists) {
            await deleteDoc(ref);
            setBookmarks((prev) => prev.filter((b) => b.noteId !== note.id));
          } else {
            const payload = {
              noteId: note.id,
              title: note.title.slice(0, LIMITS.MAX_NOTE_TITLE),
              degreeCode: note.degreeCode.slice(0, LIMITS.MAX_DEGREE_CODE),
              semesterNumber: note.semesterNumber,
              subjectName: note.subjectName.slice(0, LIMITS.MAX_SUBJECT_NAME),
              createdAt: serverTimestamp(),
            };
            await setDoc(ref, payload);
            setBookmarks((prev) => [
              {
                noteId: note.id,
                title: payload.title,
                degreeCode: payload.degreeCode,
                semesterNumber: payload.semesterNumber,
                subjectName: payload.subjectName,
                createdAtMs: Date.now(),
              },
              ...prev,
            ]);
          }
        } catch (error) {
          handleFirestoreError(
            error,
            exists ? OperationType.DELETE : OperationType.CREATE,
            `users/${user.uid}/bookmarks/${note.id}`
          );
        }
      } else {
        setBookmarks((prev) => {
          const next = exists
            ? prev.filter((b) => b.noteId !== note.id)
            : [
                {
                  noteId: note.id,
                  title: note.title,
                  degreeCode: note.degreeCode,
                  semesterNumber: note.semesterNumber,
                  subjectName: note.subjectName,
                  createdAtMs: Date.now(),
                },
                ...prev,
              ];
          try {
            localStorage.setItem(GUEST_BOOKMARKS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }
    },
    [bookmarks, user]
  );

  const recordViewed = useCallback((noteId: string) => {
    setRecentlyViewedIds((prev) => {
      const next = [noteId, ...prev.filter((id) => id !== noteId)].slice(0, 12);
      try {
        localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Avoid unused import warning
  void limit;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        authModalOpen,
        openAuthModal: () => setAuthModalOpen(true),
        closeAuthModal: () => setAuthModalOpen(false),
        signInWithGoogle,
        signOut,
        getIdToken,
        bookmarks,
        isBookmarked,
        toggleBookmark,
        recentlyViewedIds,
        recordViewed,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  STARTER_CHAPTERS,
  STARTER_DEGREES,
  STARTER_NOTES,
  STARTER_SEMESTERS,
  STARTER_SUBJECTS,
} from '../lib/seedData';
import type {
  Chapter,
  ContactMessage,
  ContentReport,
  Degree,
  FileFormat,
  NoteResource,
  NoteStatus,
  ReportReason,
  ReportStatus,
  ResourceType,
  Semester,
  Subject,
  UploadRecord,
  UserProfile,
} from '../lib/types';
import { LIMITS, makeSafeId, slugify } from '../lib/validation';
import { useAuth } from './AuthContext';

export interface CreateNoteInput {
  title: string;
  description: string;
  degreeId: string;
  semesterNumber: number;
  subjectId: string;
  chapterId?: string;
  chapterTitle: string;
  resourceType: ResourceType;
  fileFormat: FileFormat;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  fileHash?: string;
  tags?: string[];
  university?: string;
  status?: NoteStatus;
}

interface DataContextValue {
  degrees: Degree[];
  semesters: Semester[];
  subjects: Subject[];
  chapters: Chapter[];
  publicNotes: NoteResource[];
  myUploads: NoteResource[];
  allNotesAdmin: NoteResource[];
  uploadRecordsAdmin: UploadRecord[];
  reportsAdmin: ContentReport[];
  contactMessagesAdmin: ContactMessage[];
  profilesAdmin: UserProfile[];
  loading: boolean;
  refreshPublic: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
  checkDuplicateHash: (hash: string) => boolean;
  createNoteSubmission: (input: CreateNoteInput) => Promise<NoteResource>;
  updateNoteStatusAdmin: (noteId: string, status: NoteStatus, rejectionReason?: string) => Promise<void>;
  updateNoteAdmin: (noteId: string, patch: Partial<Pick<NoteResource, 'title' | 'description' | 'chapterTitle' | 'resourceType' | 'status' | 'tags'>>) => Promise<void>;
  deleteNoteAdmin: (note: NoteResource) => Promise<void>;
  recordDownload: (note: NoteResource) => Promise<void>;
  addDegreeAdmin: (input: { code: string; name: string; description: string; department?: string; semestersCount?: number; university?: string }) => Promise<void>;
  deleteDegreeAdmin: (degreeId: string) => Promise<void>;
  addSubjectAdmin: (input: { degreeId: string; semesterNumber: number; code?: string; name: string; description?: string; creditHours?: number; university?: string }) => Promise<void>;
  deleteSubjectAdmin: (subjectId: string) => Promise<void>;
  addChapterAdmin: (input: { subjectId: string; number: number; title: string; summary?: string }) => Promise<void>;
  deleteChapterAdmin: (chapterId: string) => Promise<void>;
  submitReport: (input: { noteId: string; noteTitle: string; reason: ReportReason; details: string }) => Promise<void>;
  updateReportStatusAdmin: (reportId: string, status: ReportStatus) => Promise<void>;
  deleteReportAdmin: (reportId: string) => Promise<void>;
  submitContactMessage: (input: { name: string; email: string; subject: string; message: string }) => Promise<void>;
  updateContactStatusAdmin: (messageId: string, status: 'new' | 'replied' | 'archived') => Promise<void>;
  toggleUserAdminRole: (target: UserProfile, grant: boolean) => Promise<void>;
  syncStarterCatalogToFirestore: () => Promise<number>;
}

const DataContext = createContext<DataContextValue | null>(null);

const LOCAL_DL_KEY = 'studyvault_download_counts';

function getLocalDownloadCounts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LOCAL_DL_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function mapDocToNote(id: string, d: Record<string, unknown>): NoteResource {
  return {
    id,
    slug: String(d.slug || id),
    title: String(d.title || ''),
    description: String(d.description || ''),
    degreeId: String(d.degreeId || ''),
    degreeCode: String(d.degreeCode || ''),
    semesterNumber: Number(d.semesterNumber || 1),
    subjectId: String(d.subjectId || ''),
    subjectName: String(d.subjectName || ''),
    chapterId: d.chapterId ? String(d.chapterId) : undefined,
    chapterTitle: String(d.chapterTitle || ''),
    resourceType: String(d.resourceType || 'PDF Notes') as ResourceType,
    fileFormat: String(d.fileFormat || 'PDF') as FileFormat,
    fileName: String(d.fileName || ''),
    fileUrl: String(d.fileUrl || ''),
    fileSizeBytes: Number(d.fileSizeBytes || 0),
    fileHash: d.fileHash ? String(d.fileHash) : undefined,
    contributorUid: String(d.contributorUid || ''),
    contributorName: String(d.contributorName || 'Student'),
    status: String(d.status || 'pending') as NoteStatus,
    rejectionReason: d.rejectionReason ? String(d.rejectionReason) : undefined,
    downloadCount: Number(d.downloadCount || 0),
    tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
    university: d.university ? String(d.university) : undefined,
    createdAtMs: (d.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? Date.now(),
    updatedAtMs: (d.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? Date.now(),
  };
}

function mergeById<T extends { id: string }>(defaults: T[], live: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of defaults) map.set(item.id, item);
  for (const item of live) map.set(item.id, item);
  return Array.from(map.values());
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { user, profile, authReady, isAdmin, getIdToken } = useAuth();

  const [liveDegrees, setLiveDegrees] = useState<Degree[]>([]);
  const [liveSemesters, setLiveSemesters] = useState<Semester[]>([]);
  const [liveSubjects, setLiveSubjects] = useState<Subject[]>([]);
  const [liveChapters, setLiveChapters] = useState<Chapter[]>([]);
  const [liveApprovedNotes, setLiveApprovedNotes] = useState<NoteResource[]>([]);
  const [myUploads, setMyUploads] = useState<NoteResource[]>([]);
  const [allNotesAdmin, setAllNotesAdmin] = useState<NoteResource[]>([]);
  const [uploadRecordsAdmin, setUploadRecordsAdmin] = useState<UploadRecord[]>([]);
  const [reportsAdmin, setReportsAdmin] = useState<ContentReport[]>([]);
  const [contactMessagesAdmin, setContactMessagesAdmin] = useState<ContactMessage[]>([]);
  const [profilesAdmin, setProfilesAdmin] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [localDlCounts, setLocalDlCounts] = useState<Record<string, number>>(getLocalDownloadCounts);

  const degrees = useMemo(() => mergeById(STARTER_DEGREES, liveDegrees), [liveDegrees]);
  const semesters = useMemo(() => mergeById(STARTER_SEMESTERS, liveSemesters), [liveSemesters]);
  const subjects = useMemo(() => mergeById(STARTER_SUBJECTS, liveSubjects), [liveSubjects]);
  const chapters = useMemo(() => mergeById(STARTER_CHAPTERS, liveChapters), [liveChapters]);

  const publicNotes = useMemo(() => {
    const merged = mergeById(STARTER_NOTES, liveApprovedNotes)
      .filter((n) => n.status === 'approved')
      .map((n) => ({
        ...n,
        downloadCount: n.downloadCount + (localDlCounts[n.id] || 0),
      }));
    return merged.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [liveApprovedNotes, localDlCounts]);

  const refreshPublic = useCallback(async () => {
    setLoading(true);
    try {
      const [degSnap, semSnap, subSnap, chSnap, notesSnap] = await Promise.all([
        getDocs(query(collection(db, 'degrees'), limit(50))),
        getDocs(query(collection(db, 'semesters'), limit(200))),
        getDocs(query(collection(db, 'subjects'), limit(200))),
        getDocs(query(collection(db, 'chapters'), limit(300))),
        getDocs(query(collection(db, 'notes'), where('status', '==', 'approved'), limit(150))),
      ]);

      setLiveDegrees(
        degSnap.docs.map((ds) => {
          const d = ds.data();
          return {
            id: ds.id,
            code: String(d.code || ''),
            name: String(d.name || ''),
            description: String(d.description || ''),
            department: d.department ? String(d.department) : undefined,
            semestersCount: Number(d.semestersCount || 8),
            imageUrl: d.imageUrl ? String(d.imageUrl) : undefined,
            university: d.university ? String(d.university) : undefined,
          };
        })
      );

      setLiveSemesters(
        semSnap.docs.map((ds) => {
          const d = ds.data();
          return {
            id: ds.id,
            degreeId: String(d.degreeId || ''),
            number: Number(d.number || 1),
            title: String(d.title || `Semester ${d.number || 1}`),
            focus: d.focus ? String(d.focus) : undefined,
          };
        })
      );

      setLiveSubjects(
        subSnap.docs.map((ds) => {
          const d = ds.data();
          return {
            id: ds.id,
            degreeId: String(d.degreeId || ''),
            degreeCode: String(d.degreeCode || ''),
            semesterNumber: Number(d.semesterNumber || 1),
            code: d.code ? String(d.code) : undefined,
            name: String(d.name || ''),
            description: d.description ? String(d.description) : undefined,
            creditHours: typeof d.creditHours === 'number' ? d.creditHours : 3,
            university: d.university ? String(d.university) : undefined,
          };
        })
      );

      setLiveChapters(
        chSnap.docs.map((ds) => {
          const d = ds.data();
          return {
            id: ds.id,
            subjectId: String(d.subjectId || ''),
            number: Number(d.number || 1),
            title: String(d.title || ''),
            summary: d.summary ? String(d.summary) : undefined,
          };
        })
      );

      setLiveApprovedNotes(notesSnap.docs.map((ds) => mapDocToNote(ds.id, ds.data())));
    } catch (error) {
      console.error('Failed loading catalog:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshUserData = useCallback(async () => {
    if (!user) {
      setMyUploads([]);
      return;
    }
    try {
      const snap = await getDocs(
        query(collection(db, 'notes'), where('contributorUid', '==', user.uid), limit(100))
      );
      const list = snap.docs
        .map((ds) => mapDocToNote(ds.id, ds.data()))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      setMyUploads(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notes');
    }
  }, [user]);

  const refreshAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const [notesSnap, uploadsSnap, reportsSnap, messagesSnap, profilesSnap] = await Promise.all([
        getDocs(query(collection(db, 'notes'), limit(200))),
        getDocs(query(collection(db, 'uploads'), limit(200))),
        getDocs(query(collection(db, 'reports'), limit(100))),
        getDocs(query(collection(db, 'contactMessages'), limit(100))),
        getDocs(query(collection(db, 'profiles'), limit(150))),
      ]);

      setAllNotesAdmin(
        notesSnap.docs
          .map((ds) => mapDocToNote(ds.id, ds.data()))
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
      );

      setUploadRecordsAdmin(
        uploadsSnap.docs.map((ds) => {
          const d = ds.data();
          return {
            id: ds.id,
            noteId: String(d.noteId || ''),
            uploaderUid: String(d.uploaderUid || ''),
            uploaderName: d.uploaderName ? String(d.uploaderName) : undefined,
            fileName: String(d.fileName || ''),
            fileHash: String(d.fileHash || ''),
            fileSizeBytes: Number(d.fileSizeBytes || 0),
            status: String(d.status || 'pending') as NoteStatus,
            reviewedBy: d.reviewedBy ? String(d.reviewedBy) : undefined,
            reviewNote: d.reviewNote ? String(d.reviewNote) : undefined,
            createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: d.updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
      );

      setReportsAdmin(
        reportsSnap.docs.map((ds) => {
          const d = ds.data();
          return {
            id: ds.id,
            noteId: String(d.noteId || ''),
            noteTitle: String(d.noteTitle || ''),
            reporterUid: String(d.reporterUid || ''),
            reporterName: d.reporterName ? String(d.reporterName) : undefined,
            reason: String(d.reason || 'Other') as ReportReason,
            details: String(d.details || ''),
            status: String(d.status || 'open') as ReportStatus,
            createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: d.updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
      );

      setContactMessagesAdmin(
        messagesSnap.docs.map((ds) => {
          const d = ds.data();
          return {
            id: ds.id,
            name: String(d.name || ''),
            email: String(d.email || ''),
            subject: String(d.subject || ''),
            message: String(d.message || ''),
            status: String(d.status || 'new') as 'new' | 'replied' | 'archived',
            createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
          };
        })
      );

      setProfilesAdmin(
        profilesSnap.docs.map((ds) => {
          const d = ds.data();
          return {
            uid: ds.id,
            displayName: String(d.displayName || 'Student'),
            email: String(d.email || ''),
            photoUrl: d.photoUrl ? String(d.photoUrl) : undefined,
            role: d.role === 'admin' ? 'admin' : 'student',
            university: d.university ? String(d.university) : undefined,
            degreeCode: d.degreeCode ? String(d.degreeCode) : undefined,
            createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: d.updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin-collections');
    }
  }, [user, isAdmin]);

  useEffect(() => {
    void refreshPublic();
  }, [refreshPublic]);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      void refreshUserData();
      if (isAdmin) void refreshAdminData();
    } else {
      setMyUploads([]);
      setAllNotesAdmin([]);
      setUploadRecordsAdmin([]);
      setReportsAdmin([]);
      setContactMessagesAdmin([]);
      setProfilesAdmin([]);
    }
  }, [authReady, user, isAdmin, refreshUserData, refreshAdminData]);

  const checkDuplicateHash = useCallback(
    (hash: string) => {
      if (!hash) return false;
      const pool = [...publicNotes, ...myUploads, ...allNotesAdmin];
      return pool.some((n) => n.fileHash && n.fileHash === hash);
    },
    [publicNotes, myUploads, allNotesAdmin]
  );

  const createNoteSubmission = useCallback(
    async (input: CreateNoteInput): Promise<NoteResource> => {
      if (!user) throw new Error('Please sign in to upload study notes.');
      const degree = degrees.find((d) => d.id === input.degreeId);
      const subject = subjects.find((s) => s.id === input.subjectId);
      if (!degree || !subject) {
        throw new Error('Selected degree or subject could not be found.');
      }

      const noteId = makeSafeId('note', input.title);
      const uploadId = makeSafeId('upl', input.title);
      const status: NoteStatus = isAdmin && input.status === 'approved' ? 'approved' : 'pending';
      const contributorName = (profile?.displayName || user.displayName || 'Student').slice(0, LIMITS.MAX_DISPLAY_NAME);
      const cleanTags = (input.tags || [])
        .map((t) => t.trim().slice(0, LIMITS.MAX_TAG_LEN))
        .filter(Boolean)
        .slice(0, LIMITS.MAX_TAGS);

      const noteDoc = {
        id: noteId,
        slug: slugify(input.title, 120),
        title: input.title.trim().slice(0, LIMITS.MAX_NOTE_TITLE),
        description: input.description.trim().slice(0, LIMITS.MAX_NOTE_DESC),
        degreeId: degree.id,
        degreeCode: degree.code,
        semesterNumber: input.semesterNumber,
        subjectId: subject.id,
        subjectName: subject.name,
        chapterId: input.chapterId || '',
        chapterTitle: input.chapterTitle.trim().slice(0, LIMITS.MAX_CHAPTER_TITLE),
        resourceType: input.resourceType,
        fileFormat: input.fileFormat,
        fileName: input.fileName.slice(0, LIMITS.MAX_FILE_NAME),
        fileUrl: input.fileUrl.slice(0, 500),
        fileSizeBytes: Math.max(1, Math.min(input.fileSizeBytes, 20971520)),
        fileHash: (input.fileHash || '').slice(0, 128),
        contributorUid: user.uid,
        contributorName,
        status,
        downloadCount: 0,
        tags: cleanTags,
        university: (input.university || '').trim().slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'notes', noteId), noteDoc);
        batch.set(doc(db, 'uploads', uploadId), {
          id: uploadId,
          noteId,
          uploaderUid: user.uid,
          uploaderName: contributorName,
          fileName: noteDoc.fileName,
          fileHash: noteDoc.fileHash || `hash-${noteId}`,
          fileSizeBytes: noteDoc.fileSizeBytes,
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `notes/${noteId}`);
      }

      const created: NoteResource = {
        ...noteDoc,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
      await Promise.all([refreshUserData(), status === 'approved' ? refreshPublic() : Promise.resolve(), isAdmin ? refreshAdminData() : Promise.resolve()]);
      return created;
    },
    [user, profile, degrees, subjects, isAdmin, refreshPublic, refreshUserData, refreshAdminData]
  );

  const updateNoteStatusAdmin = useCallback(
    async (noteId: string, status: NoteStatus, rejectionReason = '') => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await updateDoc(doc(db, 'notes', noteId), {
          status,
          rejectionReason: rejectionReason.slice(0, 400),
          updatedAt: serverTimestamp(),
        });
        const relatedUpload = uploadRecordsAdmin.find((u) => u.noteId === noteId);
        if (relatedUpload && user) {
          await updateDoc(doc(db, 'uploads', relatedUpload.id), {
            status,
            reviewedBy: user.uid,
            reviewNote: rejectionReason.slice(0, 400),
            updatedAt: serverTimestamp(),
          });
        }
        await Promise.all([refreshPublic(), refreshAdminData(), refreshUserData()]);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notes/${noteId}`);
      }
    },
    [isAdmin, uploadRecordsAdmin, user, refreshPublic, refreshAdminData, refreshUserData]
  );

  const updateNoteAdmin = useCallback(
    async (
      noteId: string,
      patch: Partial<Pick<NoteResource, 'title' | 'description' | 'chapterTitle' | 'resourceType' | 'status' | 'tags'>>
    ) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await updateDoc(doc(db, 'notes', noteId), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
        await Promise.all([refreshPublic(), refreshAdminData()]);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notes/${noteId}`);
      }
    },
    [isAdmin, refreshPublic, refreshAdminData]
  );

  const deleteNoteAdmin = useCallback(
    async (note: NoteResource) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await deleteDoc(doc(db, 'notes', note.id));
        if (note.fileUrl.startsWith('/api/files/')) {
          const fileName = decodeURIComponent(note.fileUrl.replace('/api/files/', '').split('?')[0]);
          const token = await getIdToken();
          if (token) {
            await fetch(`/api/files/${encodeURIComponent(fileName)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
          }
        }
        await Promise.all([refreshPublic(), refreshAdminData()]);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `notes/${note.id}`);
      }
    },
    [isAdmin, getIdToken, refreshPublic, refreshAdminData]
  );

  const recordDownload = useCallback(
    async (note: NoteResource) => {
      // Optimistically bump local counter for immediate UX feedback on catalog defaults
      if (note.isCatalogDefault && !liveApprovedNotes.some((n) => n.id === note.id)) {
        setLocalDlCounts((prev) => {
          const next = { ...prev, [note.id]: (prev[note.id] || 0) + 1 };
          try {
            localStorage.setItem(LOCAL_DL_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      } else {
        try {
          await updateDoc(doc(db, 'notes', note.id), {
            downloadCount: increment(1),
          });
          setLiveApprovedNotes((prev) =>
            prev.map((n) => (n.id === note.id ? { ...n, downloadCount: n.downloadCount + 1 } : n))
          );
        } catch {
          // Non-fatal analytics error
        }
      }

      try {
        const dlId = makeSafeId('dl', note.id);
        await setDoc(doc(db, 'downloads', dlId), {
          id: dlId,
          noteId: note.id.slice(0, 128),
          noteTitle: note.title.slice(0, 180),
          userUid: user?.uid || 'guest',
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal analytics error
      }
    },
    [liveApprovedNotes, user]
  );

  const addDegreeAdmin = useCallback(
    async (input: { code: string; name: string; description: string; department?: string; semestersCount?: number; university?: string }) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      const id = makeSafeId('deg', input.code);
      try {
        const semestersCount = Math.min(12, Math.max(1, input.semestersCount || 8));
        const batch = writeBatch(db);
        batch.set(doc(db, 'degrees', id), {
          id,
          code: input.code.trim().toUpperCase().slice(0, LIMITS.MAX_DEGREE_CODE),
          name: input.name.trim().slice(0, LIMITS.MAX_DEGREE_NAME),
          description: input.description.trim().slice(0, LIMITS.MAX_DEGREE_DESC),
          department: (input.department || '').trim().slice(0, 120),
          semestersCount,
          university: (input.university || '').trim().slice(0, 160),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        for (let n = 1; n <= semestersCount; n++) {
          const semId = `${id}-sem-${n}`;
          batch.set(doc(db, 'semesters', semId), {
            id: semId,
            degreeId: id,
            number: n,
            title: `Semester ${n}`,
            focus: 'Customizable university syllabus and subjects.',
          });
        }
        await batch.commit();
        await refreshPublic();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `degrees/${id}`);
      }
    },
    [isAdmin, refreshPublic]
  );

  const deleteDegreeAdmin = useCallback(
    async (degreeId: string) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await deleteDoc(doc(db, 'degrees', degreeId));
        await refreshPublic();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `degrees/${degreeId}`);
      }
    },
    [isAdmin, refreshPublic]
  );

  const addSubjectAdmin = useCallback(
    async (input: { degreeId: string; semesterNumber: number; code?: string; name: string; description?: string; creditHours?: number; university?: string }) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      const degree = degrees.find((d) => d.id === input.degreeId);
      if (!degree) throw new Error('Degree not found.');
      const id = makeSafeId(`sub-${degree.code.toLowerCase()}-${input.semesterNumber}`, input.name);
      try {
        await setDoc(doc(db, 'subjects', id), {
          id,
          degreeId: degree.id,
          degreeCode: degree.code,
          semesterNumber: input.semesterNumber,
          code: (input.code || '').trim().slice(0, 32),
          name: input.name.trim().slice(0, LIMITS.MAX_SUBJECT_NAME),
          description: (input.description || '').trim().slice(0, LIMITS.MAX_SUBJECT_DESC),
          creditHours: Math.min(12, Math.max(1, input.creditHours || 3)),
          university: (input.university || '').trim().slice(0, 160),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await refreshPublic();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `subjects/${id}`);
      }
    },
    [isAdmin, degrees, refreshPublic]
  );

  const deleteSubjectAdmin = useCallback(
    async (subjectId: string) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await deleteDoc(doc(db, 'subjects', subjectId));
        await refreshPublic();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `subjects/${subjectId}`);
      }
    },
    [isAdmin, refreshPublic]
  );

  const addChapterAdmin = useCallback(
    async (input: { subjectId: string; number: number; title: string; summary?: string }) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      const id = makeSafeId('ch', `${input.subjectId}-${input.number}`);
      try {
        await setDoc(doc(db, 'chapters', id), {
          id,
          subjectId: input.subjectId,
          number: Math.min(50, Math.max(1, input.number)),
          title: input.title.trim().slice(0, LIMITS.MAX_CHAPTER_TITLE),
          summary: (input.summary || '').trim().slice(0, 400),
        });
        await refreshPublic();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `chapters/${id}`);
      }
    },
    [isAdmin, refreshPublic]
  );

  const deleteChapterAdmin = useCallback(
    async (chapterId: string) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await deleteDoc(doc(db, 'chapters', chapterId));
        await refreshPublic();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `chapters/${chapterId}`);
      }
    },
    [isAdmin, refreshPublic]
  );

  const submitReport = useCallback(
    async (input: { noteId: string; noteTitle: string; reason: ReportReason; details: string }) => {
      if (!user) throw new Error('Please sign in to submit a content report.');
      const id = makeSafeId('rep', input.noteId);
      try {
        await setDoc(doc(db, 'reports', id), {
          id,
          noteId: input.noteId.slice(0, 128),
          noteTitle: input.noteTitle.slice(0, 180),
          reporterUid: user.uid,
          reporterName: (profile?.displayName || user.displayName || 'Student').slice(0, 120),
          reason: input.reason,
          details: input.details.trim().slice(0, LIMITS.MAX_REPORT_DETAILS),
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (isAdmin) await refreshAdminData();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
      }
    },
    [user, profile, isAdmin, refreshAdminData]
  );

  const updateReportStatusAdmin = useCallback(
    async (reportId: string, status: ReportStatus) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await updateDoc(doc(db, 'reports', reportId), {
          status,
          updatedAt: serverTimestamp(),
        });
        await refreshAdminData();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
      }
    },
    [isAdmin, refreshAdminData]
  );

  const deleteReportAdmin = useCallback(
    async (reportId: string) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await deleteDoc(doc(db, 'reports', reportId));
        await refreshAdminData();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `reports/${reportId}`);
      }
    },
    [isAdmin, refreshAdminData]
  );

  const submitContactMessage = useCallback(
    async (input: { name: string; email: string; subject: string; message: string }) => {
      const id = makeSafeId('msg', input.subject);
      try {
        await setDoc(doc(db, 'contactMessages', id), {
          id,
          name: input.name.trim().slice(0, 120),
          email: input.email.trim().slice(0, 200),
          subject: input.subject.trim().slice(0, 160),
          message: input.message.trim().slice(0, LIMITS.MAX_CONTACT_MESSAGE),
          status: 'new',
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `contactMessages/${id}`);
      }
    },
    []
  );

  const updateContactStatusAdmin = useCallback(
    async (messageId: string, status: 'new' | 'replied' | 'archived') => {
      if (!isAdmin) throw new Error('Administrator access required.');
      try {
        await updateDoc(doc(db, 'contactMessages', messageId), { status });
        await refreshAdminData();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `contactMessages/${messageId}`);
      }
    },
    [isAdmin, refreshAdminData]
  );

  const toggleUserAdminRole = useCallback(
    async (target: UserProfile, grant: boolean) => {
      if (!isAdmin || !user) throw new Error('Administrator access required.');
      try {
        if (grant) {
          await setDoc(doc(db, 'admins', target.uid), {
            uid: target.uid,
            email: target.email,
            grantedBy: user.uid,
            createdAt: serverTimestamp(),
          });
        } else {
          await deleteDoc(doc(db, 'admins', target.uid));
        }
        await updateDoc(doc(db, 'profiles', target.uid), {
          role: grant ? 'admin' : 'student',
          updatedAt: serverTimestamp(),
        });
        await refreshAdminData();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `admins/${target.uid}`);
      }
    },
    [isAdmin, user, refreshAdminData]
  );

  const syncStarterCatalogToFirestore = useCallback(async (): Promise<number> => {
    if (!isAdmin || !user) throw new Error('Administrator access required.');
    const batch = writeBatch(db);
    let count = 0;

    for (const deg of STARTER_DEGREES) {
      batch.set(doc(db, 'degrees', deg.id), {
        id: deg.id,
        code: deg.code,
        name: deg.name,
        description: deg.description,
        department: deg.department || '',
        semestersCount: deg.semestersCount,
        imageUrl: deg.imageUrl || '',
        university: deg.university || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }

    for (const sub of STARTER_SUBJECTS) {
      batch.set(doc(db, 'subjects', sub.id), {
        id: sub.id,
        degreeId: sub.degreeId,
        degreeCode: sub.degreeCode,
        semesterNumber: sub.semesterNumber,
        code: sub.code || '',
        name: sub.name,
        description: sub.description || '',
        creditHours: sub.creditHours || 3,
        university: sub.university || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }

    for (const ch of STARTER_CHAPTERS) {
      batch.set(doc(db, 'chapters', ch.id), {
        id: ch.id,
        subjectId: ch.subjectId,
        number: ch.number,
        title: ch.title,
        summary: ch.summary || '',
      });
      count++;
    }

    for (const note of STARTER_NOTES) {
      batch.set(doc(db, 'notes', note.id), {
        id: note.id,
        slug: note.slug,
        title: note.title,
        description: note.description,
        degreeId: note.degreeId,
        degreeCode: note.degreeCode,
        semesterNumber: note.semesterNumber,
        subjectId: note.subjectId,
        subjectName: note.subjectName,
        chapterId: note.chapterId || '',
        chapterTitle: note.chapterTitle,
        resourceType: note.resourceType,
        fileFormat: note.fileFormat,
        fileName: note.fileName,
        fileUrl: note.fileUrl,
        fileSizeBytes: note.fileSizeBytes,
        contributorUid: user.uid,
        contributorName: note.contributorName,
        status: 'approved',
        downloadCount: note.downloadCount,
        tags: note.tags || [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }

    await batch.commit();
    await Promise.all([refreshPublic(), refreshAdminData()]);
    return count;
  }, [isAdmin, user, refreshPublic, refreshAdminData]);

  return (
    <DataContext.Provider
      value={{
        degrees,
        semesters,
        subjects,
        chapters,
        publicNotes,
        myUploads,
        allNotesAdmin,
        uploadRecordsAdmin,
        reportsAdmin,
        contactMessagesAdmin,
        profilesAdmin,
        loading,
        refreshPublic,
        refreshUserData,
        refreshAdminData,
        checkDuplicateHash,
        createNoteSubmission,
        updateNoteStatusAdmin,
        updateNoteAdmin,
        deleteNoteAdmin,
        recordDownload,
        addDegreeAdmin,
        deleteDegreeAdmin,
        addSubjectAdmin,
        deleteSubjectAdmin,
        addChapterAdmin,
        deleteChapterAdmin,
        submitReport,
        updateReportStatusAdmin,
        deleteReportAdmin,
        submitContactMessage,
        updateContactStatusAdmin,
        toggleUserAdminRole,
        syncStarterCatalogToFirestore,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

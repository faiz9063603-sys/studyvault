export type UserRole = 'student' | 'admin';

export type NoteStatus = 'pending' | 'approved' | 'rejected';

export type FileFormat = 'PDF' | 'DOCX' | 'PPTX';

export type ResourceType =
  | 'PDF Notes'
  | 'Handwritten Notes'
  | 'Lecture Notes'
  | 'Assignments'
  | 'Past Papers'
  | 'MCQs'
  | 'Important Questions'
  | 'Solved Exercises'
  | 'Chapter Notes';

export type ReportReason =
  | 'Copyright Violation'
  | 'Incorrect Material'
  | 'Broken File'
  | 'Duplicate Upload'
  | 'Other';

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  role: UserRole;
  university?: string;
  degreeCode?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Degree {
  id: string;
  code: string;
  name: string;
  description: string;
  department?: string;
  semestersCount: number;
  imageUrl?: string;
  university?: string;
}

export interface Semester {
  id: string;
  degreeId: string;
  number: number;
  title: string;
  focus?: string;
}

export interface Subject {
  id: string;
  degreeId: string;
  degreeCode: string;
  semesterNumber: number;
  code?: string;
  name: string;
  description?: string;
  creditHours?: number;
  university?: string;
}

export interface Chapter {
  id: string;
  subjectId: string;
  number: number;
  title: string;
  summary?: string;
}

export interface NoteResource {
  id: string;
  slug: string;
  title: string;
  description: string;
  degreeId: string;
  degreeCode: string;
  semesterNumber: number;
  subjectId: string;
  subjectName: string;
  chapterId?: string;
  chapterTitle: string;
  resourceType: ResourceType;
  fileFormat: FileFormat;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  fileHash?: string;
  contributorUid: string;
  contributorName: string;
  status: NoteStatus;
  rejectionReason?: string;
  downloadCount: number;
  tags?: string[];
  university?: string;
  createdAtMs: number;
  updatedAtMs: number;
  isCatalogDefault?: boolean;
}

export interface UploadRecord {
  id: string;
  noteId: string;
  uploaderUid: string;
  uploaderName?: string;
  fileName: string;
  fileHash: string;
  fileSizeBytes: number;
  status: NoteStatus;
  reviewedBy?: string;
  reviewNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ContentReport {
  id: string;
  noteId: string;
  noteTitle: string;
  reporterUid: string;
  reporterName?: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'replied' | 'archived';
  createdAtMs: number;
}

export interface BookmarkItem {
  noteId: string;
  title: string;
  degreeCode?: string;
  semesterNumber?: number;
  subjectName?: string;
  createdAtMs: number;
}

export type SortOption = 'latest' | 'popular' | 'az';

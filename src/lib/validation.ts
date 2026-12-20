import type { FileFormat, ReportReason, ResourceType } from './types';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  MAX_ID_LEN: 128,
  MAX_DISPLAY_NAME: 120,
  MAX_EMAIL: 200,
  MAX_DEGREE_CODE: 24,
  MAX_DEGREE_NAME: 140,
  MAX_DEGREE_DESC: 600,
  MAX_SUBJECT_NAME: 140,
  MAX_SUBJECT_DESC: 400,
  MAX_CHAPTER_TITLE: 160,
  MAX_NOTE_TITLE: 180,
  MIN_NOTE_TITLE: 3,
  MAX_NOTE_DESC: 1200,
  MIN_NOTE_DESC: 10,
  MAX_FILE_NAME: 220,
  MAX_FILE_SIZE_BYTES: 15 * 1024 * 1024, // 15 MB
  MAX_TAGS: 10,
  MAX_TAG_LEN: 48,
  MAX_REPORT_DETAILS: 1000,
  MIN_REPORT_DETAILS: 5,
  MAX_CONTACT_MESSAGE: 2000,
  MIN_CONTACT_MESSAGE: 10,
  ADMIN_EMAIL: 'faiz9063603@gmail.com',
} as const;

export const RESOURCE_TYPES: ResourceType[] = [
  'PDF Notes',
  'Handwritten Notes',
  'Lecture Notes',
  'Assignments',
  'Past Papers',
  'MCQs',
  'Important Questions',
  'Solved Exercises',
  'Chapter Notes',
];

export const FILE_FORMATS: FileFormat[] = ['PDF', 'DOCX', 'PPTX'];

export const REPORT_REASONS: ReportReason[] = [
  'Copyright Violation',
  'Incorrect Material',
  'Broken File',
  'Duplicate Upload',
  'Other',
];

export function slugify(input: string, maxLen = 96): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen) || 'item';
}

export function makeSafeId(prefix: string, name: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 24);
  const cleanName = slugify(name, 48);
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}-${cleanName}-${suffix}`.slice(0, LIMITS.MAX_ID_LEN);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatDate(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function validateUploadFile(file: File): string | null {
  const allowedExt = /\.(pdf|docx|pptx)$/i;
  if (!allowedExt.test(file.name)) {
    return 'Please choose a PDF, DOCX, or PPTX file.';
  }
  if (file.size === 0) {
    return 'The selected file is empty.';
  }
  if (file.size > LIMITS.MAX_FILE_SIZE_BYTES) {
    return 'File size exceeds the 15 MB maximum limit.';
  }
  return null;
}

export async function computeSha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buf);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function isSafeHttpOrRelativeUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/api/')) return true;
  if (url.startsWith('/src/')) return true;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

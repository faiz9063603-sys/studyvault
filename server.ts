import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import dotenv from 'dotenv';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'faiz9063603@gmail.com').trim().toLowerCase();

const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Initialize Firebase Admin strictly for verifyIdToken (requires zero IAM)
const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
});

function detectFormatFromMagicBytes(buffer: Buffer): { ext: string; format: 'PDF' | 'DOCX' | 'PPTX'; mime: string } | null {
  if (buffer.length < 4) return null;
  // PDF starts with %PDF-
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return { ext: '.pdf', format: 'PDF', mime: 'application/pdf' };
  }
  // OOXML ZIP header (PK\x03\x04) for DOCX / PPTX
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    const snippet = buffer.subarray(0, Math.min(buffer.length, 4096)).toString('latin1');
    if (snippet.includes('word/')) {
      return {
        ext: '.docx',
        format: 'DOCX',
        mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      };
    }
    if (snippet.includes('ppt/')) {
      return {
        ext: '.pptx',
        format: 'PPTX',
        mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      };
    }
  }
  return null;
}

function sanitizeDownloadFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\- ]+/g, '').replace(/\s+/g, '_').slice(0, 140) || 'studyvault_note.pdf';
}

function resolveSafeUploadPath(fileName: string): string | null {
  const safeName = path.basename(fileName);
  if (!/^[a-zA-Z0-9_\-]+\.(pdf|docx|pptx)$/i.test(safeName)) return null;
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      return res.status(401).json({ error: 'Missing authentication token.' });
    }
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  await requireAuth(req, res, () => {
    const user = req.user;
    if (!user || !user.email_verified || (user.email || '').toLowerCase() !== ADMIN_EMAIL) {
      return res.status(403).json({ error: 'Administrator privileges required.' });
    }
    next();
  });
}

// Curated academic PDF generator content for starter StudyVault library
const SAMPLE_PDF_TOPICS: Record<string, {
  title: string;
  degree: string;
  semester: string;
  subject: string;
  chapter: string;
  type: string;
  contributor: string;
  summary: string;
  sections: { heading: string; bullets: string[] }[];
}> = {
  'pf-pointers-memory': {
    title: 'Programming Fundamentals: Pointers, Arrays & Dynamic Memory',
    degree: 'BSCS',
    semester: 'Semester 1',
    subject: 'Programming Fundamentals',
    chapter: 'Chapter 5: Pointers & Memory Model',
    type: 'PDF Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Structured guide covering stack vs heap allocation, pointer arithmetic, pass-by-reference patterns, and safe memory deallocation in C++.',
    sections: [
      { heading: '1. Memory Layout Basics', bullets: [
        'Stack stores local variables and function activation frames in LIFO order.',
        'Heap stores dynamically allocated objects requested via new / malloc.',
        'Always initialize pointers to nullptr before assigning a valid address.',
      ]},
      { heading: '2. Pointer Arithmetic & Arrays', bullets: [
        'Array name decays to a pointer pointing to index 0: arr == &arr[0].',
        'Incrementing ptr advances by sizeof(*ptr) bytes, not 1 byte.',
        'Prefer bounds checking to prevent undefined buffer-overflow reads.',
      ]},
      { heading: '3. Common Exam Practice Questions', bullets: [
        'Trace the output of double-pointer swaps across nested helper functions.',
        'Explain dangling pointers vs memory leaks with minimal code examples.',
        'Implement dynamic array resizing doubling capacity in O(1) amortized time.',
      ]},
    ],
  },
  'calc-limits-continuity': {
    title: 'Calculus I: Limits, Continuity & Derivative Rules',
    degree: 'BSCS',
    semester: 'Semester 1',
    subject: 'Calculus',
    chapter: 'Chapter 2: Limits & Differentiation',
    type: 'Lecture Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Worked examples for one-sided limits, Squeeze Theorem, epsilon-delta intuition, chain rule, and implicit differentiation.',
    sections: [
      { heading: '1. Evaluating Limits Analytically', bullets: [
        'Direct substitution works whenever the function is continuous at x = c.',
        'Resolve 0/0 indeterminate forms via factoring, rationalization, or L-Hopital rule.',
        'Limit exists iff left-hand limit equals right-hand limit at the target point.',
      ]},
      { heading: '2. Three Conditions for Continuity', bullets: [
        'f(c) is defined in the domain of the function.',
        'lim(x -> c) f(x) exists as a finite real number.',
        'lim(x -> c) f(x) equals f(c) with no jump or removable hole.',
      ]},
      { heading: '3. High-Yield Differentiation Rules', bullets: [
        'Product Rule: d/dx [u*v] = u\'v + uv\'.',
        'Quotient Rule: d/dx [u/v] = (u\'v - uv\') / v^2.',
        'Chain Rule: d/dx [f(g(x))] = f\'(g(x)) * g\'(x).',
      ]},
    ],
  },
  'eng-academic-writing': {
    title: 'English Composition: Essay Structure & Technical Clarity',
    degree: 'BSCS',
    semester: 'Semester 1',
    subject: 'English',
    chapter: 'Chapter 3: Academic Writing & Citations',
    type: 'Chapter Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Concise handbook for thesis crafting, paragraph coherence, active voice editing, and APA/IEEE citation formatting.',
    sections: [
      { heading: '1. Thesis & Paragraph Architecture', bullets: [
        'State a single arguable claim at the end of your introduction paragraph.',
        'Use PEEL inside body paragraphs: Point, Evidence, Explanation, Link.',
        'Eliminate filler phrasing to keep academic prose precise and direct.',
      ]},
      { heading: '2. Grammar & Mechanics Checklist', bullets: [
        'Ensure subject-verb agreement across long prepositional phrases.',
        'Resolve comma splices with a semicolon, period, or coordinating conjunction.',
        'Maintain consistent tense when describing algorithms and literature findings.',
      ]},
    ],
  },
  'physics-electrostatics': {
    title: 'Applied Physics: Electrostatics & Gauss Law Solved Set',
    degree: 'BSCS',
    semester: 'Semester 1',
    subject: 'Applied Physics',
    chapter: 'Chapter 4: Electric Fields & Flux',
    type: 'Solved Exercises',
    contributor: 'StudyVault Editorial',
    summary: 'Formula sheet and step-by-step derivations covering Coulomb law, electric field superposition, Gauss law symmetry, and potential energy.',
    sections: [
      { heading: '1. Core Formulas', bullets: [
        'Coulomb Force: F = k * |q1 * q2| / r^2 where k = 8.99 x 10^9 N*m^2/C^2.',
        'Electric Flux: Phi_E = integral(E . dA) = Q_enclosed / epsilon_0.',
        'Potential Difference: Delta V = - integral(E . ds).',
      ]},
      { heading: '2. Choosing Gaussian Surfaces', bullets: [
        'Spherical symmetry: concentric sphere for point charges and shells.',
        'Cylindrical symmetry: coaxial cylinder for long charged wires.',
        'Planar symmetry: Gaussian pillbox across infinite charged sheets.',
      ]},
    ],
  },
  'oop-polymorphism-solid': {
    title: 'OOP Complete Guide: Inheritance, Polymorphism & SOLID',
    degree: 'BSCS',
    semester: 'Semester 2',
    subject: 'Object Oriented Programming',
    chapter: 'Chapter 4: Runtime Polymorphism',
    type: 'Handwritten Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Clean breakdown of virtual tables, abstract interfaces, composition over inheritance, and all five SOLID design principles.',
    sections: [
      { heading: '1. Four Pillars Recap', bullets: [
        'Encapsulation hides internal state behind validated methods.',
        'Abstraction exposes essential contracts without implementation details.',
        'Polymorphism dispatches overridden behavior dynamically via v-tables.',
      ]},
      { heading: '2. SOLID Checklist for Exams & Projects', bullets: [
        'Single Responsibility: one cohesive reason for each class to change.',
        'Open/Closed: extend via interfaces without editing tested core code.',
        'Liskov Substitution: subclasses must honor parent preconditions and invariants.',
      ]},
    ],
  },
  'dld-kmaps-simplification': {
    title: 'Digital Logic Design: Karnaugh Maps & Boolean Algebra',
    degree: 'BSCS',
    semester: 'Semester 2',
    subject: 'Digital Logic Design',
    chapter: 'Chapter 3: Gate-Level Minimization',
    type: 'PDF Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Visual steps for 2-, 3-, and 4-variable K-maps, prime implicants, don\'t-care conditions, and universal NAND/NOR gate conversions.',
    sections: [
      { heading: '1. K-Map Grouping Rules', bullets: [
        'Group only powers of two: 1, 2, 4, 8, or 16 adjacent 1-cells.',
        'Remember wrap-around adjacency across top/bottom and left/right edges.',
        'Include don\'t-care (X) cells only when they enlarge a group.',
      ]},
      { heading: '2. De Morgan Laws', bullets: [
        '(A + B)\' = A\' . B\'',
        '(A . B)\' = A\' + B\'',
        'Double negation eliminates redundant inverter pairs in NAND implementations.',
      ]},
    ],
  },
  'discrete-graph-theory': {
    title: 'Discrete Structures: Graphs, Trees & Proof Techniques',
    degree: 'BSCS',
    semester: 'Semester 2',
    subject: 'Discrete Structures',
    chapter: 'Chapter 6: Graphs & Induction',
    type: 'Past Papers',
    contributor: 'StudyVault Editorial',
    summary: 'Past paper compilation featuring mathematical induction, pigeonhole principle, Euler/Hamiltonian paths, and bipartite graph proofs.',
    sections: [
      { heading: '1. Mathematical Induction Template', bullets: [
        'Base Case: verify P(n0) directly.',
        'Inductive Hypothesis: assume P(k) holds for arbitrary k >= n0.',
        'Inductive Step: prove P(k + 1) using P(k) without circular steps.',
      ]},
      { heading: '2. Handshaking Lemma', bullets: [
        'Sum of all vertex degrees equals twice the number of edges: sum(deg(v)) = 2|E|.',
        'Every finite graph has an even number of odd-degree vertices.',
      ]},
    ],
  },
  'comm-presentations': {
    title: 'Communication Skills: Technical Presentations & Reports',
    degree: 'BSCS',
    semester: 'Semester 2',
    subject: 'Communication Skills',
    chapter: 'Chapter 2: Persuasive & Technical Speaking',
    type: 'Assignments',
    contributor: 'StudyVault Editorial',
    summary: 'Rubric-aligned guide for structuring engineering proposals, executive summaries, slide clarity, and active listening exercises.',
    sections: [
      { heading: '1. Executive Summary Formula', bullets: [
        'Open with the problem context in 2 crisp sentences.',
        'State the proposed recommendation and measurable expected impact.',
        'Close with resource summary and concrete next milestone.',
      ]},
    ],
  },
  'dsa-trees-graphs': {
    title: 'DSA Master Notes: Trees, Heaps, Graphs & Complexity',
    degree: 'BSCS',
    semester: 'Semester 3',
    subject: 'Data Structures and Algorithms',
    chapter: 'Chapter 5: Trees & Graph Traversals',
    type: 'PDF Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Comprehensive exam prep covering BFS/DFS, Dijkstra shortest path, AVL rotations, binary heaps, and Big-O recurrence analysis.',
    sections: [
      { heading: '1. Time Complexity Cheat Sheet', bullets: [
        'Binary Search: O(log n) worst-case on sorted random-access arrays.',
        'Merge Sort / Heap Sort: O(n log n) guaranteed worst-case.',
        'BFS & DFS using adjacency lists: O(V + E).',
      ]},
      { heading: '2. Self-Balancing AVL Rotations', bullets: [
        'Balance factor bf(node) = height(left) - height(right) must stay in {-1, 0, +1}.',
        'LL -> right rotation; RR -> left rotation; LR/RL -> double rotation.',
      ]},
      { heading: '3. Shortest Path Algorithms', bullets: [
        'Dijkstra requires non-negative edge weights; O((V + E) log V) with min-heap.',
        'Bellman-Ford handles negative weights and detects negative cycles in O(VE).',
      ]},
    ],
  },
  'db-normalization-sql': {
    title: 'Database Systems: ER Modeling, 1NF–BCNF & SQL Joins',
    degree: 'BSCS',
    semester: 'Semester 3',
    subject: 'Database Systems',
    chapter: 'Chapter 4: Functional Dependencies & Normalization',
    type: 'Solved Exercises',
    contributor: 'StudyVault Editorial',
    summary: 'Step-by-step normalization exercises from unnormalized tables through BCNF, plus ACID transaction isolation and indexing basics.',
    sections: [
      { heading: '1. Normal Forms Summary', bullets: [
        '1NF: atomic column values, no repeating groups.',
        '2NF: 1NF + no partial dependency of non-prime attributes on candidate key.',
        '3NF: 2NF + no transitive dependencies; BCNF: every determinant is a superkey.',
      ]},
      { heading: '2. ACID Transactions', bullets: [
        'Atomicity, Consistency, Isolation, Durability guarantee safe concurrent updates.',
        'B+ Tree indexes accelerate range queries and foreign-key joins.',
      ]},
    ],
  },
  'cn-osi-tcpip': {
    title: 'Computer Networks: OSI Layers, Subnetting & TCP/IP MCQs',
    degree: 'BSCS',
    semester: 'Semester 3',
    subject: 'Computer Networks',
    chapter: 'Chapter 3: Network Layer & IPv4 Subnetting',
    type: 'MCQs',
    contributor: 'StudyVault Editorial',
    summary: '80+ exam-focused MCQs and worked CIDR subnetting tables spanning Transport, Network, Data Link, and Physical layers.',
    sections: [
      { heading: '1. Quick Subnetting Formulas', bullets: [
        'Usable hosts per subnet = 2^(host bits) - 2.',
        '/24 -> 254 hosts, /25 -> 126 hosts, /26 -> 62 hosts, /28 -> 14 hosts.',
      ]},
      { heading: '2. TCP vs UDP Comparison', bullets: [
        'TCP: connection-oriented, ordered delivery, flow and congestion control.',
        'UDP: lightweight datagrams, low overhead, ideal for DNS and live media.',
      ]},
    ],
  },
  'la-eigenvalues': {
    title: 'Linear Algebra: Matrices, Vector Spaces & Eigenvalues',
    degree: 'BSCS',
    semester: 'Semester 3',
    subject: 'Linear Algebra',
    chapter: 'Chapter 5: Eigenvalues & Diagonalization',
    type: 'Important Questions',
    contributor: 'StudyVault Editorial',
    summary: 'Core theorems and solved exam questions covering Gaussian elimination, rank-nullity, orthogonality, and SVD applications in CS.',
    sections: [
      { heading: '1. Computing Eigenvalues', bullets: [
        'Solve characteristic equation det(A - lambda * I) = 0.',
        'Find eigenvectors from nullspace N(A - lambda * I).',
        'A is diagonalizable iff it has n linearly independent eigenvectors.',
      ]},
    ],
  },
  'asm-x86-registers': {
    title: 'Assembly Language: x86 Registers, Stack Frames & Interrupts',
    degree: 'BSCS',
    semester: 'Semester 3',
    subject: 'Assembly Language',
    chapter: 'Chapter 2: x86 Architecture & Procedures',
    type: 'Lecture Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Clear overview of AX/BX/CX/DX registers, FLAGS register, CALL/RET stack frame layout, and common DOS/BIOS interrupt patterns.',
    sections: [
      { heading: '1. General Purpose Registers', bullets: [
        'EAX/AX: accumulator for arithmetic and return values.',
        'ECX/CX: loop counter used automatically by LOOP instructions.',
        'ESP/SP and EBP/BP: stack pointer and base frame pointer.',
      ]},
    ],
  },
  'pp-ethics-ip': {
    title: 'Professional Practices: Computing Ethics & Software Law',
    degree: 'BSCS',
    semester: 'Semester 3',
    subject: 'Professional Practices',
    chapter: 'Chapter 1: ACM Code & Intellectual Property',
    type: 'PDF Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Concise study notes on ACM/IEEE ethical standards, privacy legislation, copyright/patents, and software licensing models.',
    sections: [
      { heading: '1. Core Professional Principles', bullets: [
        'Prioritize public safety, data privacy, and transparent risk reporting.',
        'Respect licensing terms (MIT, Apache 2.0, GPL) when reusing open-source libraries.',
      ]},
    ],
  },
  'bsit-web-security': {
    title: 'Web Systems & Technologies: HTTP, REST & Security Basics',
    degree: 'BSIT',
    semester: 'Semester 3',
    subject: 'Web Systems and Technologies',
    chapter: 'Chapter 4: Authentication & Safe APIs',
    type: 'PDF Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Practical guide to REST status codes, CORS, input validation, parameterized queries, and modern web app architecture.',
    sections: [
      { heading: '1. Essential Web Security Controls', bullets: [
        'Always validate untrusted payloads server-side with strict schemas.',
        'Use parameterized queries to prevent SQL injection.',
        'Keep secrets exclusively in environment variables on the server.',
      ]},
    ],
  },
  'se-requirements-uml': {
    title: 'Software Engineering: Requirements, SRS & UML Diagrams',
    degree: 'SE',
    semester: 'Semester 3',
    subject: 'Software Requirements Engineering',
    chapter: 'Chapter 3: Functional Modeling & Use Cases',
    type: 'Lecture Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Templates and review checklists for writing clear IEEE SRS specifications, use case narratives, sequence diagrams, and sprint backlogs.',
    sections: [
      { heading: '1. Functional vs Non-Functional Requirements', bullets: [
        'Functional: exact behaviors the system must perform.',
        'Non-functional: measurable quality goals such as latency, uptime, and accessibility.',
      ]},
    ],
  },
  'bba-financial-accounting': {
    title: 'Financial Accounting: Balance Sheets & Cash Flow Ratios',
    degree: 'BBA',
    semester: 'Semester 2',
    subject: 'Financial Accounting',
    chapter: 'Chapter 4: Financial Statement Analysis',
    type: 'Solved Exercises',
    contributor: 'StudyVault Editorial',
    summary: 'Double-entry ledger walkthroughs, liquidity/profitability ratio formulas, and end-to-end statement preparation practice.',
    sections: [
      { heading: '1. Fundamental Accounting Equation', bullets: [
        'Assets = Liabilities + Owner Equity.',
        'Current Ratio = Current Assets / Current Liabilities.',
        'Net Profit Margin = Net Income / Total Revenue.',
      ]},
    ],
  },
};

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function generateStudyPdf(topicKey: string): Promise<Buffer> {
  const topic = SAMPLE_PDF_TOPICS[topicKey] || {
    title: topicKey.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    degree: 'Academic Library',
    semester: 'All Semesters',
    subject: 'StudyVault Resource',
    chapter: 'Reference Sheet',
    type: 'PDF Notes',
    contributor: 'StudyVault Editorial',
    summary: 'Structured academic summary prepared for StudyVault students.',
    sections: [
      { heading: 'Study Overview', bullets: [
        'Review key definitions, worked examples, and chapter review questions before exams.',
        'Bookmark this resource in StudyVault to revisit it before midterms and finals.',
      ]},
    ],
  };

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const blue = rgb(0.145, 0.388, 0.922);
  const indigo = rgb(0.427, 0.157, 0.851);
  const slate900 = rgb(0.059, 0.09, 0.165);
  const slate600 = rgb(0.278, 0.333, 0.412);
  const slate400 = rgb(0.58, 0.639, 0.722);
  const lineGray = rgb(0.886, 0.91, 0.941);

  // Header accent stripe
  page.drawRectangle({ x: 0, y: 786, width: 612, height: 6, color: blue });
  page.drawRectangle({ x: 380, y: 786, width: 232, height: 6, color: indigo });

  // Brand lockup
  page.drawText('StudyVault', { x: 48, y: 742, size: 14, font: fontBold, color: blue });
  page.drawText('Your Complete Study Library', { x: 132, y: 743, size: 10, font: fontRegular, color: slate400 });

  // Metadata line
  const metaLine = `${topic.degree}  ·  ${topic.semester}  ·  ${topic.type}`;
  page.drawText(metaLine, { x: 48, y: 706, size: 10, font: fontBold, color: indigo });

  // Title
  let y = 678;
  for (const line of wrapText(topic.title, 46)) {
    page.drawText(line, { x: 48, y, size: 21, font: fontBold, color: slate900 });
    y -= 28;
  }

  y -= 4;
  page.drawText(`${topic.subject}  ·  ${topic.chapter}`, { x: 48, y, size: 11, font: fontRegular, color: slate600 });
  y -= 16;
  page.drawText(`Contributor: ${topic.contributor}`, { x: 48, y, size: 10, font: fontRegular, color: slate400 });

  y -= 18;
  page.drawLine({ start: { x: 48, y }, end: { x: 564, y }, thickness: 1, color: lineGray });
  y -= 26;

  // Summary paragraph
  page.drawText('Summary', { x: 48, y, size: 12, font: fontBold, color: slate900 });
  y -= 18;
  for (const line of wrapText(topic.summary, 86)) {
    page.drawText(line, { x: 48, y, size: 11, font: fontRegular, color: slate600 });
    y -= 16;
  }

  y -= 14;
  for (const section of topic.sections) {
    if (y < 120) break;
    page.drawText(section.heading, { x: 48, y, size: 13, font: fontBold, color: blue });
    y -= 20;
    for (const bullet of section.bullets) {
      const wrapped = wrapText(bullet, 80);
      wrapped.forEach((line, idx) => {
        page.drawText(idx === 0 ? `-  ${line}` : `   ${line}`, {
          x: 56,
          y,
          size: 11,
          font: fontRegular,
          color: slate900,
        });
        y -= 16;
      });
      y -= 4;
    }
    y -= 10;
  }

  // Footer
  page.drawLine({ start: { x: 48, y: 58 }, end: { x: 564, y: 58 }, thickness: 1, color: lineGray });
  page.drawText('StudyVault – Learn, Share, Grow', { x: 48, y: 40, size: 9, font: fontRegular, color: slate400 });
  page.drawText('Page 1 of 1', { x: 514, y: 40, size: 9, font: fontRegular, color: slate400 });

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Security headers for file delivery & standard hardening (no X-Frame-Options so iframe preview works cleanly)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Dynamic SEO sitemap.xml
app.get('/sitemap.xml', (req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  const routes = [
    '/',
    '/browse',
    '/degrees',
    '/degrees/bscs',
    '/degrees/bsit',
    '/degrees/se',
    '/degrees/cs',
    '/degrees/bba',
    '/upload',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
  ];
  const today = new Date().toISOString().split('T')[0];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map((r) => `  <url><loc>${baseUrl}${r}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq></url>`).join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

app.get('/robots.txt', (req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

// Upload validated PDF/DOCX/PPTX file (authenticated via Firebase ID token)
app.post('/api/files/upload', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'File exceeds the 15 MB size limit.' });
      }
      return res.status(400).json({ error: 'Invalid upload request.' });
    }
    if (err) {
      return res.status(400).json({ error: 'Could not process uploaded file.' });
    }

    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'Please select a PDF, DOCX, or PPTX file to upload.' });
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return res.status(415).json({ error: 'Only PDF, DOCX, and PPTX documents are supported.' });
    }

    const detected = detectFormatFromMagicBytes(file.buffer);
    if (!detected) {
      return res.status(415).json({ error: 'File contents do not match a valid PDF, DOCX, or PPTX document.' });
    }

    const fileHash = crypto.createHash('sha256').update(file.buffer).digest('hex');
    const storedName = `${crypto.randomUUID()}${detected.ext}`;
    const targetPath = resolveSafeUploadPath(storedName);
    if (!targetPath) {
      return res.status(500).json({ error: 'Could not allocate safe storage path.' });
    }

    try {
      fs.writeFileSync(targetPath, file.buffer, { flag: 'wx' });
    } catch {
      return res.status(500).json({ error: 'Failed to store uploaded file.' });
    }

    return res.status(201).json({
      fileName: storedName,
      originalName: sanitizeDownloadFilename(file.originalname),
      fileFormat: detected.format,
      fileSizeBytes: file.size,
      fileHash,
      fileUrl: `/api/files/${encodeURIComponent(storedName)}`,
    });
  });
});

// Stream uploaded file safely
app.get('/api/files/:fileName', (req: Request, res: Response) => {
  const filePath = resolveSafeUploadPath(String(req.params.fileName || ''));
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found.' });
  }

  const downloadMode = req.query.download === '1';
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };
  const customTitle = sanitizeDownloadFilename(String(req.query.name || path.basename(filePath)));

  res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
  res.setHeader('Content-Disposition', `${downloadMode ? 'attachment' : 'inline'}; filename="${customTitle}"`);
  return res.sendFile(filePath);
});

// Delete uploaded file (Admin only)
app.delete('/api/files/:fileName', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const filePath = resolveSafeUploadPath(String(req.params.fileName || ''));
  if (!filePath) {
    return res.status(400).json({ error: 'Invalid file name.' });
  }
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found.' });
  }
  try {
    fs.unlinkSync(filePath);
    return res.json({ deleted: true });
  } catch {
    return res.status(500).json({ error: 'Could not delete file.' });
  }
});

// Generate authentic study PDFs for curated starter resources
app.get('/api/sample-pdf/:slug', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 80);
  if (!slug) {
    return res.status(400).json({ error: 'Invalid PDF identifier.' });
  }
  try {
    const pdfBuffer = await generateStudyPdf(slug);
    const downloadMode = req.query.download === '1';
    const fileLabel = sanitizeDownloadFilename(`${slug}.pdf`);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${downloadMode ? 'attachment' : 'inline'}; filename="${fileLabel}"`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(pdfBuffer);
  } catch {
    return res.status(500).json({ error: 'Could not generate PDF preview.' });
  }
});

// Health endpoint (lightweight, no internals)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyVault server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudyVault server:', err);
  process.exit(1);
});

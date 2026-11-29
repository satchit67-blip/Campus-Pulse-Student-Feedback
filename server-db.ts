import Database from 'better-sqlite3';
import path from 'path';

export interface QuestionItem {
  id: string;
  text: string;
  type: 'rating' | 'text';
}

export interface UserRecord {
  id: number;
  username: string;
  name: string;
  role: 'student' | 'teacher' | 'admin';
  created_at: string;
}

export interface FormRecord {
  id: number;
  title: string;
  category: 'Teacher' | 'Course' | 'Facility';
  description: string;
  created_by: string;
  questions: QuestionItem[];
  created_at: string;
}

export interface ResponseRecord {
  id: number;
  form_id: number;
  student_usn: string;
  answers: Record<string, number | string>;
  submitted_at: string;
}

const DB_PATH = path.resolve(process.cwd(), 'feedback.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'teacher', 'admin')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS forms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Teacher', 'Course', 'Facility')),
      description TEXT DEFAULT '',
      created_by TEXT NOT NULL,
      questions_json TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      form_id INTEGER NOT NULL,
      student_usn TEXT NOT NULL,
      answers_json TEXT NOT NULL,
      submitted_at TEXT DEFAULT (datetime('now')),
      UNIQUE(form_id, student_usn),
      FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (userCountRow.count === 0) {
    const insertUser = db.prepare(
      'INSERT OR IGNORE INTO users (username, name, role) VALUES (?, ?, ?)'
    );
    const seedUsers: Array<[string, string, 'student' | 'teacher' | 'admin']> = [
      ['1TD25CS268', 'Satchit S', 'student'],
      ['1BY25CS043', 'Anjali Yadav', 'student'],
      ['1BY25CS102', 'Rohan Kulkarni', 'student'],
      ['1BY25CS115', 'Meera Nair', 'student'],
      ['prof_sharma', 'Prof. Arvind Sharma', 'teacher'],
      ['admin_bmsit', 'Dr. Kavitha Rao', 'admin'],
    ];
    for (const [username, name, role] of seedUsers) {
      insertUser.run(username, name, role);
    }
  }

  const formCountRow = db.prepare('SELECT COUNT(*) AS count FROM forms').get() as { count: number };
  if (formCountRow.count === 0) {
    const insertForm = db.prepare(
      'INSERT INTO forms (title, category, description, created_by, questions_json) VALUES (?, ?, ?, ?, ?)'
    );

    const form1Questions: QuestionItem[] = [
      { id: 'q1', text: 'Clarity of lectures and conceptual explanations', type: 'rating' },
      { id: 'q2', text: 'Coverage of process scheduling, deadlocks, and memory management', type: 'rating' },
      { id: 'q3', text: 'Alignment between classroom theory and Unix/C lab sessions', type: 'rating' },
      { id: 'q4', text: 'Availability and responsiveness for doubt resolution', type: 'rating' },
      { id: 'q5', text: 'What worked well and what should be improved in this class?', type: 'text' },
    ];

    const form2Questions: QuestionItem[] = [
      { id: 'q1', text: 'Relevance of syllabus topics to coding interviews and software design', type: 'rating' },
      { id: 'q2', text: 'Quality of lab exercises (trees, graphs, hashing, linked lists)', type: 'rating' },
      { id: 'q3', text: 'Pacing of assignments and internal assessment difficulty', type: 'rating' },
      { id: 'q4', text: 'Quality of reference slides and practice problem sets', type: 'rating' },
      { id: 'q5', text: 'Suggestions for course curriculum or lab enhancements', type: 'text' },
    ];

    const form3Questions: QuestionItem[] = [
      { id: 'q1', text: 'Cleanliness, table sanitization, and kitchen hygiene standards', type: 'rating' },
      { id: 'q2', text: 'Food quality, freshness, and menu variety', type: 'rating' },
      { id: 'q3', text: 'Queue management and service speed during peak lunch hours', type: 'rating' },
      { id: 'q4', text: 'Value for money and UPI/digital payment convenience', type: 'rating' },
      { id: 'q5', text: 'Share specific suggestions for improving the food court experience', type: 'text' },
    ];

    const res1 = insertForm.run(
      'Operating Systems - BCS303',
      'Teacher',
      'End-of-module faculty teaching evaluation for Prof. Arvind Sharma (3rd Semester CSE).',
      'prof_sharma',
      JSON.stringify(form1Questions)
    );
    const res2 = insertForm.run(
      'Data Structures & Applications - BCS304',
      'Course',
      'Curriculum pacing, lab exercise effectiveness, and study material review for BCS304.',
      'admin_bmsit',
      JSON.stringify(form2Questions)
    );
    const res3 = insertForm.run(
      'BMSIT Main Food Court',
      'Facility',
      'Campus dining hygiene, peak-hour service turnaround, and menu satisfaction survey.',
      'admin_bmsit',
      JSON.stringify(form3Questions)
    );

    const f1Id = Number(res1.lastInsertRowid);
    const f2Id = Number(res2.lastInsertRowid);
    const f3Id = Number(res3.lastInsertRowid);

    const insertResponse = db.prepare(
      'INSERT OR IGNORE INTO responses (form_id, student_usn, answers_json) VALUES (?, ?, ?)'
    );

    const seedResponses: Array<[number, string, Record<string, number | string>]> = [
      // Form 1: Operating Systems - BCS303 (left open for 1TD25CS268 to submit interactively)
      [
        f1Id,
        '1BY25CS043',
        {
          q1: 5,
          q2: 5,
          q3: 4,
          q4: 5,
          q5: 'Prof. Sharma explains CPU scheduling and Banker algorithm with crisp step-by-step traces. Sharing solved numericals before IA-2 would help even more.',
        },
      ],
      [
        f1Id,
        '1BY25CS102',
        {
          q1: 4,
          q2: 4,
          q3: 3,
          q4: 4,
          q5: 'Theory classes are structured and clear, though the Linux pthreads lab felt rushed toward the end of the semester.',
        },
      ],
      [
        f1Id,
        '1BY25CS115',
        {
          q1: 5,
          q2: 4,
          q3: 4,
          q4: 5,
          q5: 'Very approachable during office hours. Adding one dedicated recap session on virtual memory page replacement would make exam prep smoother.',
        },
      ],

      // Form 2: Data Structures & Applications - BCS304 (includes 1TD25CS268 so duplicate guard is demonstrable)
      [
        f2Id,
        '1TD25CS268',
        {
          q1: 5,
          q2: 4,
          q3: 4,
          q4: 4,
          q5: 'Graph traversal and BST lab exercises built solid intuition. More timed dry-run practice on recursion and dynamic allocation would strengthen fundamentals.',
        },
      ],
      [
        f2Id,
        '1BY25CS043',
        {
          q1: 5,
          q2: 5,
          q3: 4,
          q4: 5,
          q5: 'Well-organized syllabus directly aligned with placement preparation. The visual trace handouts for AVL rotations were super useful.',
        },
      ],
      [
        f2Id,
        '1BY25CS102',
        {
          q1: 4,
          q2: 4,
          q3: 3,
          q4: 4,
          q5: 'Strong problem sets overall, but assignment deadlines clustered right before internals. Spreading submissions weekly would improve code quality.',
        },
      ],

      // Form 3: BMSIT Main Food Court (left open for 1TD25CS268 to submit interactively)
      [
        f3Id,
        '1BY25CS043',
        {
          q1: 4,
          q2: 4,
          q3: 2,
          q4: 4,
          q5: 'South Indian breakfast counters are clean and affordable, but the lunch billing queue between 1:00 PM and 1:30 PM takes over 15 minutes.',
        },
      ],
      [
        f3Id,
        '1BY25CS102',
        {
          q1: 4,
          q2: 3,
          q3: 2,
          q4: 4,
          q5: 'Adding an extra UPI token counter and more shaded seating near the North Block entrance would significantly reduce lunch congestion.',
        },
      ],
      [
        f3Id,
        '1BY25CS115',
        {
          q1: 5,
          q2: 4,
          q3: 3,
          q4: 5,
          q5: 'Staff maintain clean counters and prices are very student-friendly. Including healthier evening snack options like sprouts or fruit bowls would be appreciated.',
        },
      ],
    ];

    for (const [formId, usn, answers] of seedResponses) {
      insertResponse.run(formId, usn, JSON.stringify(answers));
    }
  }
}

export function getDb(): Database.Database {
  return db;
}

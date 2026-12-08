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
  department: string;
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
  department: string;
  answers: Record<string, number | string>;
  submitted_at: string;
}

export interface SubmissionRow {
  id: number;
  form_id: number;
  form_title: string;
  category: 'Teacher' | 'Course' | 'Facility';
  student_usn: string;
  department: string;
  avg_rating: number;
  comment_preview: string;
  submitted_at: string;
}

export interface OverviewStats {
  total_submissions: number;
  total_forms: number;
  total_users: number;
  overall_mean_rating: number;
  most_popular_form: {
    id: number;
    title: string;
    category: string;
    total: number;
  } | null;
  department_summary: Array<{
    department: string;
    total: number;
    avg_rating: number;
  }>;
  category_summary: Array<{
    category: string;
    form_count: number;
    submission_count: number;
  }>;
}

const DB_PATH = path.resolve(process.cwd(), 'feedback.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function ensureColumn(tableName: string, columnName: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  if (!columns.some((col) => col.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'teacher', 'admin')),
      department TEXT NOT NULL DEFAULT 'CSE',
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
      department TEXT NOT NULL DEFAULT 'CSE',
      answers_json TEXT NOT NULL,
      submitted_at TEXT DEFAULT (datetime('now')),
      UNIQUE(form_id, student_usn),
      FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE
    );
  `);

  // Safe migration for pre-existing feedback.db files created prior to department tracking
  ensureColumn('users', 'department', "TEXT NOT NULL DEFAULT 'CSE'");
  ensureColumn('responses', 'department', "TEXT NOT NULL DEFAULT 'CSE'");

  seedInitialData();
  backfillSeedDepartments();
}

function backfillSeedDepartments(): void {
  // Migrate legacy seeded records if present in an existing database
  db.prepare("UPDATE users SET username = '1BY25CS059', name = 'Ashish Kumar Tambre' WHERE username = '1BY25CS043'").run();
  db.prepare("UPDATE responses SET student_usn = '1BY25CS059' WHERE student_usn = '1BY25CS043'").run();
  db.prepare("UPDATE users SET username = 'dr_shanthi', name = 'Dr. Shanthi D L' WHERE username = 'prof_sharma'").run();
  db.prepare("UPDATE users SET name = 'Dr. Narasimha Murthy M S' WHERE username = 'admin_bmsit'").run();

  const dsaFacultyQuestions: QuestionItem[] = [
    { id: 'q1', text: 'Clarity of DSA lectures and conceptual explanations', type: 'rating' },
    { id: 'q2', text: 'Coverage of trees, graphs, sorting, hashing, and complexity analysis', type: 'rating' },
    { id: 'q3', text: 'Alignment between classroom theory and DSA C/C++ lab sessions', type: 'rating' },
    { id: 'q4', text: 'Availability and responsiveness for doubt resolution', type: 'rating' },
    { id: 'q5', text: 'What worked well and what should be improved in this class?', type: 'text' },
  ];
  db.prepare(
    `UPDATE forms
     SET title = 'DSA Faculty Evaluation - Dr. Shanthi D L',
         description = 'End-of-module faculty teaching evaluation for Dr. Shanthi D L — Data Structures & Algorithms (BCS304, 3rd Semester CSE).',
         created_by = 'dr_shanthi',
         questions_json = ?
     WHERE created_by = 'prof_sharma' OR title = 'Operating Systems - BCS303'`
  ).run(JSON.stringify(dsaFacultyQuestions));

  const legacyCommentMap: Array<[string, string]> = [
    [
      'Prof. Sharma',
      'Dr. Shanthi D L explains trees, graphs, and recursion with crisp step-by-step traces. Sharing solved dry-run problems before IA-2 would help even more.',
    ],
    [
      'Linux pthreads',
      'DSA theory classes are structured and clear, though the C/C++ graph traversal lab felt slightly rushed toward the end of the module.',
    ],
    [
      'virtual memory',
      'Very approachable during office hours. Adding one dedicated recap session on AVL tree rotations and hashing would make exam prep smoother.',
    ],
    [
      'semaphore demos',
      'Hands-on recursion and binary tree demos clarified pointer manipulation immediately. Uploading lab starter C files a day early would save setup time.',
    ],
  ];
  for (const [needle, replacement] of legacyCommentMap) {
    const rows = db
      .prepare('SELECT id, answers_json FROM responses WHERE answers_json LIKE ?')
      .all(`%${needle}%`) as Array<{ id: number; answers_json: string }>;
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.answers_json) as Record<string, number | string>;
        parsed.q5 = replacement;
        db.prepare('UPDATE responses SET answers_json = ? WHERE id = ?').run(JSON.stringify(parsed), row.id);
      } catch {
        // ignore malformed
      }
    }
  }

  const deptMap: Record<string, string> = {
    '1TD25CS268': 'CSE',
    '1BY25CS059': 'CSE',
    '1BY25CS102': 'ISE',
    '1BY25CS115': 'ECE',
    '1BY25AI021': 'AIML',
    dr_shanthi: 'CSE',
    admin_bmsit: 'Administration',
  };

  const updateUserDept = db.prepare('UPDATE users SET department = ? WHERE username = ?');
  const updateRespDept = db.prepare('UPDATE responses SET department = ? WHERE student_usn = ?');

  for (const [username, dept] of Object.entries(deptMap)) {
    updateUserDept.run(dept, username);
    updateRespDept.run(dept, username);
  }
}

function seedInitialData(): void {
  const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (userCountRow.count === 0) {
    const insertUser = db.prepare(
      'INSERT OR IGNORE INTO users (username, name, role, department) VALUES (?, ?, ?, ?)'
    );
    const seedUsers: Array<[string, string, 'student' | 'teacher' | 'admin', string]> = [
      ['1TD25CS268', 'Satchit S', 'student', 'CSE'],
      ['1BY25CS059', 'Ashish Kumar Tambre', 'student', 'CSE'],
      ['1BY25CS102', 'Rohan Kulkarni', 'student', 'ISE'],
      ['1BY25CS115', 'Meera Nair', 'student', 'ECE'],
      ['1BY25AI021', 'Karthik Rao', 'student', 'AIML'],
      ['dr_shanthi', 'Dr. Shanthi D L', 'teacher', 'CSE'],
      ['admin_bmsit', 'Dr. Narasimha Murthy M S', 'admin', 'Administration'],
    ];
    for (const [username, name, role, dept] of seedUsers) {
      insertUser.run(username, name, role, dept);
    }
  } else {
    db.prepare(
      'INSERT OR IGNORE INTO users (username, name, role, department) VALUES (?, ?, ?, ?)'
    ).run('1BY25AI021', 'Karthik Rao', 'student', 'AIML');
  }

  const formCountRow = db.prepare('SELECT COUNT(*) AS count FROM forms').get() as { count: number };
  if (formCountRow.count === 0) {
    const insertForm = db.prepare(
      'INSERT INTO forms (title, category, description, created_by, questions_json) VALUES (?, ?, ?, ?, ?)'
    );

    const form1Questions: QuestionItem[] = [
      { id: 'q1', text: 'Clarity of DSA lectures and conceptual explanations', type: 'rating' },
      { id: 'q2', text: 'Coverage of trees, graphs, sorting, hashing, and complexity analysis', type: 'rating' },
      { id: 'q3', text: 'Alignment between classroom theory and DSA C/C++ lab sessions', type: 'rating' },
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
      'DSA Faculty Evaluation - Dr. Shanthi D L',
      'Teacher',
      'End-of-module faculty teaching evaluation for Dr. Shanthi D L — Data Structures & Algorithms (BCS304, 3rd Semester CSE).',
      'dr_shanthi',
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
      'INSERT OR IGNORE INTO responses (form_id, student_usn, department, answers_json) VALUES (?, ?, ?, ?)'
    );

    const seedResponses: Array<[number, string, string, Record<string, number | string>]> = [
      // Form 1: DSA Faculty Evaluation - Dr. Shanthi D L (4 submissions -> Most Active Form; left open for 1TD25CS268)
      [
        f1Id,
        '1BY25CS059',
        'CSE',
        {
          q1: 5,
          q2: 5,
          q3: 4,
          q4: 5,
          q5: 'Dr. Shanthi D L explains trees, graphs, and recursion with crisp step-by-step traces. Sharing solved dry-run problems before IA-2 would help even more.',
        },
      ],
      [
        f1Id,
        '1BY25CS102',
        'ISE',
        {
          q1: 4,
          q2: 4,
          q3: 3,
          q4: 4,
          q5: 'DSA theory classes are structured and clear, though the C/C++ graph traversal lab felt slightly rushed toward the end of the module.',
        },
      ],
      [
        f1Id,
        '1BY25CS115',
        'ECE',
        {
          q1: 5,
          q2: 4,
          q3: 4,
          q4: 5,
          q5: 'Very approachable during office hours. Adding one dedicated recap session on AVL tree rotations and hashing would make exam prep smoother.',
        },
      ],
      [
        f1Id,
        '1BY25AI021',
        'AIML',
        {
          q1: 5,
          q2: 4,
          q3: 4,
          q4: 4,
          q5: 'Hands-on recursion and binary tree demos clarified pointer manipulation immediately. Uploading lab starter C files a day early would save setup time.',
        },
      ],

      // Form 2: Data Structures & Applications - BCS304 (3 submissions; includes 1TD25CS268)
      [
        f2Id,
        '1TD25CS268',
        'CSE',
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
        '1BY25CS059',
        'CSE',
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
        'ISE',
        {
          q1: 4,
          q2: 4,
          q3: 3,
          q4: 4,
          q5: 'Strong problem sets overall, but assignment deadlines clustered right before internals. Spreading submissions weekly would improve code quality.',
        },
      ],

      // Form 3: BMSIT Main Food Court (3 submissions; left open for 1TD25CS268)
      [
        f3Id,
        '1BY25CS059',
        'CSE',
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
        'ISE',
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
        'ECE',
        {
          q1: 5,
          q2: 4,
          q3: 3,
          q4: 5,
          q5: 'Staff maintain clean counters and prices are very student-friendly. Including healthier evening snack options like sprouts or fruit bowls would be appreciated.',
        },
      ],
    ];

    for (const [formId, usn, dept, answers] of seedResponses) {
      insertResponse.run(formId, usn, dept, JSON.stringify(answers));
    }
  }
}

function extractMeanRatingFromAnswers(answersJson: string): { mean: number; firstComment: string } {
  try {
    const parsed = JSON.parse(answersJson) as Record<string, unknown>;
    const nums: number[] = [];
    let firstComment = '';
    for (const val of Object.values(parsed)) {
      if (typeof val === 'number' && val >= 1 && val <= 5) {
        nums.push(val);
      } else if (typeof val === 'string' && val.trim() && !firstComment) {
        firstComment = val.trim();
      }
    }
    const mean =
      nums.length > 0
        ? Number((nums.reduce((sum, n) => sum + n, 0) / nums.length).toFixed(2))
        : 0;
    return { mean, firstComment };
  } catch {
    return { mean: 0, firstComment: '' };
  }
}

export function getOverviewStats(): OverviewStats {
  const totalSubmissions = (
    db.prepare('SELECT COUNT(*) AS total FROM responses').get() as { total: number }
  ).total;

  const totalForms = (
    db.prepare('SELECT COUNT(*) AS total FROM forms').get() as { total: number }
  ).total;

  const totalUsers = (
    db.prepare('SELECT COUNT(*) AS total FROM users').get() as { total: number }
  ).total;

  const mostPopular = db
    .prepare(
      `
      SELECT f.id, f.title, f.category, COUNT(r.id) AS total
      FROM responses r
      JOIN forms f ON r.form_id = f.id
      GROUP BY r.form_id
      ORDER BY total DESC, f.id ASC
      LIMIT 1
    `
    )
    .get() as { id: number; title: string; category: string; total: number } | undefined;

  const deptRows = db
    .prepare(
      `
      SELECT department, COUNT(*) AS total
      FROM responses
      GROUP BY department
      ORDER BY total DESC, department ASC
    `
    )
    .all() as Array<{ department: string; total: number }>;

  const allRespRows = db
    .prepare('SELECT department, answers_json FROM responses')
    .all() as Array<{ department: string; answers_json: string }>;

  const deptRatings = new Map<string, number[]>();
  const allRatings: number[] = [];
  for (const row of allRespRows) {
    const { mean } = extractMeanRatingFromAnswers(row.answers_json);
    if (mean > 0) {
      allRatings.push(mean);
      const list = deptRatings.get(row.department) ?? [];
      list.push(mean);
      deptRatings.set(row.department, list);
    }
  }

  const departmentSummary = deptRows.map((row) => {
    const ratings = deptRatings.get(row.department) ?? [];
    const avg =
      ratings.length > 0
        ? Number((ratings.reduce((sum, n) => sum + n, 0) / ratings.length).toFixed(2))
        : 0;
    return {
      department: row.department,
      total: row.total,
      avg_rating: avg,
    };
  });

  const overallMean =
    allRatings.length > 0
      ? Number((allRatings.reduce((sum, n) => sum + n, 0) / allRatings.length).toFixed(2))
      : 0;

  const categoryRows = db
    .prepare(
      `
      SELECT
        f.category,
        COUNT(DISTINCT f.id) AS form_count,
        COUNT(r.id) AS submission_count
      FROM forms f
      LEFT JOIN responses r ON r.form_id = f.id
      GROUP BY f.category
      ORDER BY submission_count DESC, f.category ASC
    `
    )
    .all() as Array<{ category: string; form_count: number; submission_count: number }>;

  return {
    total_submissions: totalSubmissions,
    total_forms: totalForms,
    total_users: totalUsers,
    overall_mean_rating: overallMean,
    most_popular_form: mostPopular ?? null,
    department_summary: departmentSummary,
    category_summary: categoryRows,
  };
}

export function getAllSubmissions(): SubmissionRow[] {
  const rows = db
    .prepare(
      `
      SELECT
        r.id,
        r.form_id,
        f.title AS form_title,
        f.category,
        r.student_usn,
        r.department,
        r.answers_json,
        r.submitted_at
      FROM responses r
      JOIN forms f ON r.form_id = f.id
      ORDER BY r.id DESC
    `
    )
    .all() as Array<{
    id: number;
    form_id: number;
    form_title: string;
    category: 'Teacher' | 'Course' | 'Facility';
    student_usn: string;
    department: string;
    answers_json: string;
    submitted_at: string;
  }>;

  return rows.map((row) => {
    const { mean, firstComment } = extractMeanRatingFromAnswers(row.answers_json);
    return {
      id: row.id,
      form_id: row.form_id,
      form_title: row.form_title,
      category: row.category,
      student_usn: row.student_usn,
      department: row.department,
      avg_rating: mean,
      comment_preview: firstComment,
      submitted_at: row.submitted_at,
    };
  });
}

export function inspectDatabaseTables() {
  const users = db
    .prepare('SELECT id, username, name, role, department, created_at FROM users ORDER BY id ASC')
    .all();
  const forms = db
    .prepare(
      `
      SELECT
        f.id,
        f.title,
        f.category,
        f.created_by,
        f.created_at,
        (SELECT COUNT(*) FROM responses r WHERE r.form_id = f.id) AS response_count
      FROM forms f
      ORDER BY f.id ASC
    `
    )
    .all();
  const responses = db
    .prepare(
      `
      SELECT
        r.id,
        r.form_id,
        f.title AS form_title,
        r.student_usn,
        r.department,
        r.answers_json,
        r.submitted_at
      FROM responses r
      JOIN forms f ON r.form_id = f.id
      ORDER BY r.id ASC
    `
    )
    .all();
  const sequences = db.prepare('SELECT name, seq FROM sqlite_sequence ORDER BY name ASC').all();

  return {
    database_file: 'feedback.db',
    engine: 'SQLite 3 (WAL mode, Foreign Keys ON)',
    tables: {
      users,
      forms,
      responses,
      sqlite_sequence: sequences,
    },
  };
}

export function getDb(): Database.Database {
  return db;
}

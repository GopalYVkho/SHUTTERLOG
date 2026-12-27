import mysql, { type Pool, type PoolOptions } from "mysql2/promise";

const globalForMysql = globalThis as unknown as {
  __shutterlogPool?: Pool;
  __shutterlogSchemaReady?: Promise<void>;
};

export interface MysqlConnConfig {
  mode: "url" | "fields";
  database: string;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  uri?: string;
}

function sanitizeDbName(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_]/g, "");
  return cleaned || "shutterlog";
}

export function getMysqlConfig(): MysqlConnConfig | null {
  const url = (process.env.DATABASE_URL || "").trim();
  if (url && /^mysql2?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      const dbName = sanitizeDbName(parsed.pathname.replace(/^\//, "") || "shutterlog");
      return { mode: "url", uri: url, database: dbName };
    } catch {
      return null;
    }
  }

  const host = (process.env.DB_HOST || "").trim();
  const user = (process.env.DB_USERNAME || process.env.DB_USER || "").trim();
  const connection = (process.env.DB_CONNECTION || "mysql").trim().toLowerCase();

  if (connection !== "mysql" || !host || !user) {
    return null;
  }

  const port = Number(process.env.DB_PORT || 3306);
  const database = sanitizeDbName(process.env.DB_DATABASE || "shutterlog");
  const password = process.env.DB_PASSWORD ?? "";

  return {
    mode: "fields",
    host,
    port: Number.isFinite(port) && port > 0 ? port : 3306,
    user,
    password,
    database,
  };
}

export function isMySQLEnabled(): boolean {
  return getMysqlConfig() !== null;
}

const TABLE_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS books (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'guest',
    title VARCHAR(255) NOT NULL,
    filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    language VARCHAR(16) NOT NULL DEFAULT 'ta-IN',
    page_count INT NOT NULL DEFAULT 0,
    job_id VARCHAR(128) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_books_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS book_chunks (
    id VARCHAR(64) PRIMARY KEY,
    book_id VARCHAR(64) NOT NULL,
    page_number INT NOT NULL,
    content LONGTEXT NOT NULL,
    lines_json LONGTEXT NOT NULL,
    KEY idx_book_page (book_id, page_number),
    CONSTRAINT fk_chunks_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS qa_history (
    id VARCHAR(64) PRIMARY KEY,
    book_id VARCHAR(64) NOT NULL,
    question TEXT NOT NULL,
    answer LONGTEXT NOT NULL,
    found_in_source TINYINT(1) NOT NULL DEFAULT 0,
    citations_json LONGTEXT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_qa_book_time (book_id, created_at DESC),
    CONSTRAINT fk_qa_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS buddy_chats (
    id VARCHAR(64) PRIMARY KEY,
    book_id VARCHAR(64) NOT NULL,
    role VARCHAR(16) NOT NULL,
    content LONGTEXT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_chat_book_time (book_id, created_at ASC),
    CONSTRAINT fk_chat_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS daily_lessons (
    id VARCHAR(64) PRIMARY KEY,
    book_id VARCHAR(64) NOT NULL,
    lesson_date VARCHAR(10) NOT NULL,
    lesson_index INT NOT NULL,
    title_ta TEXT NOT NULL,
    title_en TEXT NOT NULL,
    summary_ta TEXT NOT NULL,
    summary_en TEXT NOT NULL,
    page_number INT NOT NULL DEFAULT 1,
    quiz_question_ta TEXT NOT NULL,
    quiz_question_en TEXT NOT NULL,
    expected_answer_key TEXT NOT NULL,
    hint_ta TEXT NOT NULL,
    completed TINYINT(1) NOT NULL DEFAULT 0,
    user_answer TEXT NULL,
    is_correct TINYINT(1) NULL,
    xp_awarded INT NULL,
    prism_yes_prob DOUBLE NULL,
    prism_score DOUBLE NULL,
    graded_at DATETIME(3) NULL,
    KEY idx_lessons_book_date (book_id, lesson_date, lesson_index),
    CONSTRAINT fk_lessons_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS progress (
    id INT PRIMARY KEY,
    xp INT NOT NULL DEFAULT 0,
    streak INT NOT NULL DEFAULT 0,
    last_active_date VARCHAR(10) NULL,
    pages_read_today INT NOT NULL DEFAULT 0,
    daily_goal_pages INT NOT NULL DEFAULT 5,
    completed_lessons_total INT NOT NULL DEFAULT 0,
    audio_played_count INT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `INSERT IGNORE INTO progress (id) VALUES (1)`,

  `CREATE TABLE IF NOT EXISTS reminder_cache (
    reminder_date VARCHAR(32) PRIMARY KEY,
    message_ta TEXT NOT NULL,
    message_en TEXT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(128) PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255) NULL,
    image TEXT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    last_login_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS user_progress (
    user_id VARCHAR(128) PRIMARY KEY,
    xp INT NOT NULL DEFAULT 0,
    streak INT NOT NULL DEFAULT 0,
    last_active_date VARCHAR(10) NULL,
    pages_read_today INT NOT NULL DEFAULT 0,
    daily_goal_pages INT NOT NULL DEFAULT 5,
    completed_lessons_total INT NOT NULL DEFAULT 0,
    audio_played_count INT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

async function initDatabase(cfg: MysqlConnConfig): Promise<Pool> {
  // Auto-create database when connecting via DB_HOST / DB_PORT / DB_USERNAME / DB_PASSWORD
  if (cfg.mode === "fields") {
    const admin = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      charset: "utf8mb4",
    });
    try {
      await admin.query(
        `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } finally {
      await admin.end();
    }
  }

  const options: PoolOptions =
    cfg.mode === "url"
      ? {
          uri: cfg.uri,
          waitForConnections: true,
          connectionLimit: 10,
          charset: "utf8mb4",
          // Hosted MySQL providers (TiDB Cloud / Aiven / etc.) require TLS over the internet
          ssl: /localhost|127\.0\.0\.1/i.test(cfg.uri || "")
            ? undefined
            : { minVersion: "TLSv1.2", rejectUnauthorized: true },
        }
      : {
          host: cfg.host,
          port: cfg.port,
          user: cfg.user,
          password: cfg.password,
          database: cfg.database,
          waitForConnections: true,
          connectionLimit: 10,
          charset: "utf8mb4",
        };

  const pool = mysql.createPool(options);

  for (const stmt of TABLE_STATEMENTS) {
    await pool.query(stmt);
  }

  // Safe idempotent migration for TiDB & MySQL: run ADD COLUMN separately from ADD INDEX
  const [cols] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'books' AND COLUMN_NAME = 'user_id'`,
    [cfg.database]
  );
  if (Array.isArray(cols) && cols.length === 0) {
    await pool.query(
      "ALTER TABLE books ADD COLUMN user_id VARCHAR(128) NOT NULL DEFAULT 'guest'"
    );
    try {
      await pool.query("CREATE INDEX idx_books_user ON books (user_id)");
    } catch {
      // index may already exist
    }
  }

  // Widen reminder_cache.reminder_date from VARCHAR(10) to VARCHAR(32) for YYYY-MM-DD:<voiceLang> keys
  try {
    const [remCols] = await pool.query(
      `SELECT CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'reminder_cache' AND COLUMN_NAME = 'reminder_date'`,
      [cfg.database]
    );
    const maxLen =
      Array.isArray(remCols) && remCols[0]
        ? Number((remCols[0] as { CHARACTER_MAXIMUM_LENGTH?: number }).CHARACTER_MAXIMUM_LENGTH ?? 0)
        : 32;
    if (maxLen > 0 && maxLen < 32) {
      await pool.query(
        "ALTER TABLE reminder_cache MODIFY COLUMN reminder_date VARCHAR(32) NOT NULL"
      );
    }
  } catch {
    // non-fatal if provider restricts MODIFY COLUMN on PK
  }

  return pool;
}

export async function getMysqlPool(): Promise<Pool> {
  const cfg = getMysqlConfig();
  if (!cfg) {
    throw new Error("MySQL is not configured.");
  }

  if (globalForMysql.__shutterlogPool && globalForMysql.__shutterlogSchemaReady) {
    await globalForMysql.__shutterlogSchemaReady;
    return globalForMysql.__shutterlogPool;
  }

  const promise = initDatabase(cfg).then((pool) => {
    globalForMysql.__shutterlogPool = pool;
  });
  globalForMysql.__shutterlogSchemaReady = promise;

  try {
    await promise;
    return globalForMysql.__shutterlogPool!;
  } catch (err) {
    // Allow retry on next request if MySQL was temporarily down
    globalForMysql.__shutterlogSchemaReady = undefined;
    globalForMysql.__shutterlogPool = undefined;
    throw err;
  }
}


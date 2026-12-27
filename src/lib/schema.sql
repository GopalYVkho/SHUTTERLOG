-- SHUTTERLOG MySQL Schema (utf8mb4 for full Tamil + English Unicode support)
-- Auto-executed by src/lib/mysql.ts on first query when MySQL env vars are configured.

CREATE DATABASE IF NOT EXISTS shutterlog
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE shutterlog;

CREATE TABLE IF NOT EXISTS books (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS book_chunks (
  id VARCHAR(64) PRIMARY KEY,
  book_id VARCHAR(64) NOT NULL,
  page_number INT NOT NULL,
  content LONGTEXT NOT NULL,
  lines_json LONGTEXT NOT NULL,
  KEY idx_book_page (book_id, page_number),
  CONSTRAINT fk_chunks_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qa_history (
  id VARCHAR(64) PRIMARY KEY,
  book_id VARCHAR(64) NOT NULL,
  question TEXT NOT NULL,
  answer LONGTEXT NOT NULL,
  found_in_source TINYINT(1) NOT NULL DEFAULT 0,
  citations_json LONGTEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_qa_book_time (book_id, created_at DESC),
  CONSTRAINT fk_qa_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS buddy_chats (
  id VARCHAR(64) PRIMARY KEY,
  book_id VARCHAR(64) NOT NULL,
  role VARCHAR(16) NOT NULL,
  content LONGTEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_chat_book_time (book_id, created_at ASC),
  CONSTRAINT fk_chat_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS daily_lessons (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS progress (
  id INT PRIMARY KEY,
  xp INT NOT NULL DEFAULT 0,
  streak INT NOT NULL DEFAULT 0,
  last_active_date VARCHAR(10) NULL,
  pages_read_today INT NOT NULL DEFAULT 0,
  daily_goal_pages INT NOT NULL DEFAULT 5,
  completed_lessons_total INT NOT NULL DEFAULT 0,
  audio_played_count INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO progress (id) VALUES (1);

CREATE TABLE IF NOT EXISTS reminder_cache (
  reminder_date VARCHAR(32) PRIMARY KEY,
  message_ta TEXT NOT NULL,
  message_en TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


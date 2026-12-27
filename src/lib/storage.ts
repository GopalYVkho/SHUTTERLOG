import crypto from "crypto";
import type { RowDataPacket } from "mysql2/promise";
import { getMysqlPool, isMySQLEnabled } from "./mysql";
import {
  addBook as jsonAddBook,
  addQAEntry as jsonAddQAEntry,
  appendBookChatTurns as jsonAppendBookChatTurns,
  clearBookChat as jsonClearBookChat,
  deleteBook as jsonDeleteBook,
  getBookById as jsonGetBookById,
  getBookChat as jsonGetBookChat,
  getTodayLessons as jsonGetTodayLessons,
  normalizeStreak,
  readDB as jsonReadDB,
  recordActivity as jsonRecordActivity,
  saveTodayLessons as jsonSaveTodayLessons,
  upsertBookChunks as jsonUpsertBookChunks,
  writeDB as jsonWriteDB,
} from "./db";
import { diffDaysYYYYMMDD, getTodayIST } from "./date";
import type {
  Book,
  BookChunk,
  ChatTurnEntry,
  DailyLesson,
  ProgressState,
  QAEntry,
} from "./types";

function toMysqlDateTime(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toISOString().slice(0, 23).replace("T", " ");
}

function fromMysqlDateTime(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return new Date(String(val)).toISOString();
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapProgressRow(row: RowDataPacket | undefined): ProgressState {
  if (!row) {
    return {
      xp: 0,
      streak: 0,
      lastActiveDate: null,
      pagesReadToday: 0,
      dailyGoalPages: 5,
      completedLessonsTotal: 0,
      audioPlayedCount: 0,
    };
  }
  return normalizeStreak({
    xp: Number(row.xp ?? 0),
    streak: Number(row.streak ?? 0),
    lastActiveDate: row.last_active_date ? String(row.last_active_date) : null,
    pagesReadToday: Number(row.pages_read_today ?? 0),
    dailyGoalPages: Number(row.daily_goal_pages ?? 5),
    completedLessonsTotal: Number(row.completed_lessons_total ?? 0),
    audioPlayedCount: Number(row.audio_played_count ?? 0),
  });
}

function mapLessonRow(row: RowDataPacket): DailyLesson {
  return {
    id: String(row.id),
    bookId: String(row.book_id),
    date: String(row.lesson_date),
    index: Number(row.lesson_index),
    titleTa: String(row.title_ta),
    titleEn: String(row.title_en),
    summaryTa: String(row.summary_ta),
    summaryEn: String(row.summary_en),
    pageNumber: Number(row.page_number),
    quizQuestionTa: String(row.quiz_question_ta),
    quizQuestionEn: String(row.quiz_question_en),
    expectedAnswerKey: String(row.expected_answer_key),
    hintTa: String(row.hint_ta),
    completed: Boolean(row.completed),
    userAnswer: row.user_answer != null ? String(row.user_answer) : undefined,
    isCorrect: row.is_correct != null ? Boolean(row.is_correct) : undefined,
    xpAwarded: row.xp_awarded != null ? Number(row.xp_awarded) : undefined,
    prismYesProb: row.prism_yes_prob != null ? Number(row.prism_yes_prob) : undefined,
    prismScore: row.prism_score != null ? Number(row.prism_score) : undefined,
    gradedAt: row.graded_at ? fromMysqlDateTime(row.graded_at) : undefined,
  };
}

function mapQARow(row: RowDataPacket): QAEntry {
  return {
    id: String(row.id),
    bookId: String(row.book_id),
    question: String(row.question),
    answer: String(row.answer),
    foundInSource: Boolean(row.found_in_source),
    citations: safeParseJson(row.citations_json, []),
    createdAt: fromMysqlDateTime(row.created_at),
  };
}

export function getStorageMode(): "mysql" | "vercel-tmp" | "local-json" {
  if (isMySQLEnabled()) return "mysql";
  return process.env.VERCEL ? "vercel-tmp" : "local-json";
}

export async function getProgress(userId = "guest"): Promise<ProgressState> {
  if (!isMySQLEnabled()) return jsonReadDB().progress;
  const pool = await getMysqlPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM user_progress WHERE user_id = ?",
    [userId]
  );
  if (rows[0]) return mapProgressRow(rows[0]);
  if (userId === "guest") {
    const [legacy] = await pool.query<RowDataPacket[]>("SELECT * FROM progress WHERE id = 1");
    return mapProgressRow(legacy[0]);
  }
  return mapProgressRow(undefined);
}

export async function recordActivity(
  opts: {
    xpDelta?: number;
    pagesDelta?: number;
    completedLesson?: boolean;
    playedAudio?: boolean;
  },
  userId = "guest"
): Promise<ProgressState> {
  if (!isMySQLEnabled()) {
    const db = jsonReadDB();
    const updated = jsonRecordActivity(db, opts);
    jsonWriteDB(db);
    return updated;
  }

  const pool = await getMysqlPool();
  const current = await getProgress(userId);
  const today = getTodayIST();
  const next = { ...current };

  if (!next.lastActiveDate) {
    next.streak = 1;
  } else {
    const gap = diffDaysYYYYMMDD(next.lastActiveDate, today);
    if (gap === 1) next.streak += 1;
    else if (gap > 1) next.streak = 1;
  }

  next.lastActiveDate = today;
  if (opts.xpDelta) next.xp += opts.xpDelta;
  if (opts.pagesDelta) next.pagesReadToday += opts.pagesDelta;
  if (opts.completedLesson) next.completedLessonsTotal += 1;
  if (opts.playedAudio) next.audioPlayedCount += 1;

  await pool.query(
    `INSERT INTO user_progress (
       user_id, xp, streak, last_active_date, pages_read_today,
       daily_goal_pages, completed_lessons_total, audio_played_count
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       xp = VALUES(xp),
       streak = VALUES(streak),
       last_active_date = VALUES(last_active_date),
       pages_read_today = VALUES(pages_read_today),
       daily_goal_pages = VALUES(daily_goal_pages),
       completed_lessons_total = VALUES(completed_lessons_total),
       audio_played_count = VALUES(audio_played_count)`,
    [
      userId,
      next.xp,
      next.streak,
      next.lastActiveDate,
      next.pagesReadToday,
      next.dailyGoalPages,
      next.completedLessonsTotal,
      next.audioPlayedCount,
    ]
  );

  return next;
}

export async function listBooks(userId = "guest"): Promise<
  {
    id: string;
    title: string;
    filename: string;
    language: "ta-IN" | "en-IN";
    pageCount: number;
    createdAt: string;
    preview: string;
  }[]
> {
  if (!isMySQLEnabled()) {
    return jsonReadDB().books.map((b) => ({
      id: b.id,
      title: b.title,
      filename: b.filename,
      language: b.language,
      pageCount: b.pageCount,
      createdAt: b.createdAt,
      preview: b.chunks[0]?.text.slice(0, 140) || "",
    }));
  }

  const pool = await getMysqlPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT b.*,
      (SELECT LEFT(c.content, 140) FROM book_chunks c
       WHERE c.book_id = b.id ORDER BY c.page_number ASC LIMIT 1) AS preview
     FROM books b
     WHERE b.user_id = ?
     ORDER BY b.created_at DESC`,
    [userId]
  );

  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    filename: String(r.filename),
    language: r.language === "en-IN" ? "en-IN" : "ta-IN",
    pageCount: Number(r.page_count ?? 0),
    createdAt: fromMysqlDateTime(r.created_at),
    preview: r.preview ? String(r.preview) : "",
  }));
}

export async function getBookById(id: string, userId?: string): Promise<Book | undefined> {
  if (!isMySQLEnabled()) return jsonGetBookById(id);
  const pool = await getMysqlPool();
  const [bookRows] = userId
    ? await pool.query<RowDataPacket[]>(
        "SELECT * FROM books WHERE id = ? AND user_id = ? LIMIT 1",
        [id, userId]
      )
    : await pool.query<RowDataPacket[]>(
        "SELECT * FROM books WHERE id = ? LIMIT 1",
        [id]
      );
  const b = bookRows[0];
  if (!b) return undefined;

  const [chunkRows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM book_chunks WHERE book_id = ? ORDER BY page_number ASC",
    [id]
  );

  const chunks: BookChunk[] = chunkRows.map((c) => ({
    id: String(c.id),
    pageNumber: Number(c.page_number),
    text: String(c.content),
    lines: safeParseJson<string[]>(c.lines_json, []),
  }));

  return {
    id: String(b.id),
    title: String(b.title),
    filename: String(b.filename),
    mimeType: String(b.mime_type),
    language: b.language === "en-IN" ? "en-IN" : "ta-IN",
    pageCount: chunks.length || Number(b.page_count ?? 0),
    chunks,
    createdAt: fromMysqlDateTime(b.created_at),
    jobId: b.job_id ? String(b.job_id) : undefined,
  };
}

export async function addBook(book: Book, userId = "guest"): Promise<Book> {
  if (!isMySQLEnabled()) return jsonAddBook(book);
  const pool = await getMysqlPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO books (id, user_id, title, filename, mime_type, language, page_count, job_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title), page_count = VALUES(page_count)`,
      [
        book.id,
        userId,
        book.title,
        book.filename,
        book.mimeType,
        book.language,
        book.chunks.length,
        book.jobId ?? null,
        toMysqlDateTime(book.createdAt),
      ]
    );
    await conn.query("DELETE FROM book_chunks WHERE book_id = ?", [book.id]);
    for (let i = 0; i < book.chunks.length; i++) {
      const c = book.chunks[i];
      await conn.query(
        `INSERT INTO book_chunks (id, book_id, page_number, content, lines_json)
         VALUES (?, ?, ?, ?, ?)`,
        [
          c.id || crypto.randomUUID(),
          book.id,
          i + 1,
          c.text,
          JSON.stringify(c.lines ?? []),
        ]
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return book;
}

export async function upsertBookChunks(
  id: string,
  chunks: BookChunk[],
  fallbackBook?: Book
): Promise<Book | null> {
  if (!isMySQLEnabled()) return jsonUpsertBookChunks(id, chunks, fallbackBook);

  const renumbered = chunks.map((c, idx) => ({
    ...c,
    id: c.id || crypto.randomUUID(),
    pageNumber: idx + 1,
  }));

  const existing = await getBookById(id);
  const target: Book | null = existing
    ? { ...existing, chunks: renumbered, pageCount: renumbered.length }
    : fallbackBook
      ? { ...fallbackBook, id, chunks: renumbered, pageCount: renumbered.length }
      : null;

  if (!target) return null;
  await addBook(target);
  return target;
}

export async function deleteBook(id: string, userId?: string): Promise<boolean> {
  if (!isMySQLEnabled()) return jsonDeleteBook(id);
  const pool = await getMysqlPool();
  const [res] = userId
    ? await pool.query("DELETE FROM books WHERE id = ? AND user_id = ?", [id, userId])
    : await pool.query("DELETE FROM books WHERE id = ?", [id]);
  const affected = (res as { affectedRows?: number }).affectedRows ?? 0;
  return affected > 0;
}

export async function addQAEntry(entry: QAEntry): Promise<QAEntry> {
  if (!isMySQLEnabled()) return jsonAddQAEntry(entry);
  const pool = await getMysqlPool();
  const exists = await getBookById(entry.bookId);
  if (!exists) return entry;

  await pool.query(
    `INSERT INTO qa_history (id, book_id, question, answer, found_in_source, citations_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.id,
      entry.bookId,
      entry.question,
      entry.answer,
      entry.foundInSource ? 1 : 0,
      JSON.stringify(entry.citations ?? []),
      toMysqlDateTime(entry.createdAt),
    ]
  );
  return entry;
}

export async function getBookQA(bookId: string): Promise<QAEntry[]> {
  if (!isMySQLEnabled()) {
    return jsonReadDB().qaHistory.filter((q) => q.bookId === bookId);
  }
  const pool = await getMysqlPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM qa_history WHERE book_id = ? ORDER BY created_at DESC LIMIT 50",
    [bookId]
  );
  return rows.map(mapQARow);
}

export async function getRecentQA(limit = 4): Promise<QAEntry[]> {
  if (!isMySQLEnabled()) {
    return jsonReadDB().qaHistory.slice(0, limit);
  }
  const pool = await getMysqlPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM qa_history ORDER BY created_at DESC LIMIT ?",
    [limit]
  );
  return rows.map(mapQARow);
}

export async function saveTodayLessons(
  bookId: string,
  lessons: DailyLesson[]
): Promise<DailyLesson[]> {
  if (!isMySQLEnabled()) return jsonSaveTodayLessons(bookId, lessons);
  const pool = await getMysqlPool();
  const today = getTodayIST();
  const exists = await getBookById(bookId);
  if (!exists) return lessons;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      "DELETE FROM daily_lessons WHERE book_id = ? AND lesson_date = ?",
      [bookId, today]
    );
    for (const l of lessons) {
      await conn.query(
        `INSERT INTO daily_lessons (
          id, book_id, lesson_date, lesson_index,
          title_ta, title_en, summary_ta, summary_en, page_number,
          quiz_question_ta, quiz_question_en, expected_answer_key, hint_ta, completed
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          l.id,
          l.bookId,
          l.date,
          l.index,
          l.titleTa,
          l.titleEn,
          l.summaryTa,
          l.summaryEn,
          l.pageNumber,
          l.quizQuestionTa,
          l.quizQuestionEn,
          l.expectedAnswerKey,
          l.hintTa,
          l.completed ? 1 : 0,
        ]
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return lessons;
}

export async function getTodayLessons(bookId?: string): Promise<DailyLesson[]> {
  if (!isMySQLEnabled()) return jsonGetTodayLessons(bookId);
  const pool = await getMysqlPool();
  const today = getTodayIST();
  const [rows] = bookId
    ? await pool.query<RowDataPacket[]>(
        "SELECT * FROM daily_lessons WHERE lesson_date = ? AND book_id = ? ORDER BY lesson_index ASC",
        [today, bookId]
      )
    : await pool.query<RowDataPacket[]>(
        "SELECT * FROM daily_lessons WHERE lesson_date = ? ORDER BY lesson_index ASC",
        [today]
      );
  return rows.map(mapLessonRow);
}

export async function getLessonById(id: string): Promise<DailyLesson | undefined> {
  if (!isMySQLEnabled()) {
    return jsonReadDB().lessons.find((l) => l.id === id);
  }
  const pool = await getMysqlPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM daily_lessons WHERE id = ? LIMIT 1",
    [id]
  );
  return rows[0] ? mapLessonRow(rows[0]) : undefined;
}

export async function updateLessonGrade(lesson: DailyLesson): Promise<void> {
  if (!isMySQLEnabled()) {
    const db = jsonReadDB();
    const idx = db.lessons.findIndex((l) => l.id === lesson.id);
    if (idx >= 0) db.lessons[idx] = lesson;
    else db.lessons.push(lesson);
    jsonWriteDB(db);
    return;
  }
  const pool = await getMysqlPool();
  await pool.query(
    `UPDATE daily_lessons
     SET completed = ?, user_answer = ?, is_correct = ?, xp_awarded = ?,
         prism_yes_prob = ?, prism_score = ?, graded_at = ?
     WHERE id = ?`,
    [
      lesson.completed ? 1 : 0,
      lesson.userAnswer ?? null,
      lesson.isCorrect != null ? (lesson.isCorrect ? 1 : 0) : null,
      lesson.xpAwarded ?? null,
      lesson.prismYesProb ?? null,
      lesson.prismScore ?? null,
      lesson.gradedAt ? toMysqlDateTime(lesson.gradedAt) : null,
      lesson.id,
    ]
  );
}

export async function getBookChat(bookId: string): Promise<ChatTurnEntry[]> {
  if (!isMySQLEnabled()) return jsonGetBookChat(bookId);
  const pool = await getMysqlPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM buddy_chats WHERE book_id = ? ORDER BY created_at ASC LIMIT 60",
    [bookId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    bookId: String(r.book_id),
    role: r.role === "assistant" ? "assistant" : "user",
    content: String(r.content),
    createdAt: fromMysqlDateTime(r.created_at),
  }));
}

export async function appendBookChatTurns(
  bookId: string,
  turns: ChatTurnEntry[]
): Promise<ChatTurnEntry[]> {
  if (!isMySQLEnabled()) return jsonAppendBookChatTurns(bookId, turns);
  const pool = await getMysqlPool();
  const exists = await getBookById(bookId);
  if (exists) {
    for (const t of turns) {
      await pool.query(
        `INSERT INTO buddy_chats (id, book_id, role, content, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [t.id, t.bookId, t.role, t.content, toMysqlDateTime(t.createdAt)]
      );
    }
    return getBookChat(bookId);
  }
  return turns;
}

export async function clearBookChat(bookId: string): Promise<void> {
  if (!isMySQLEnabled()) {
    jsonClearBookChat(bookId);
    return;
  }
  const pool = await getMysqlPool();
  await pool.query("DELETE FROM buddy_chats WHERE book_id = ?", [bookId]);
}

export async function getReminderCache(
  date: string
): Promise<{ date: string; messageTa: string; messageEn: string } | null> {
  if (!isMySQLEnabled()) {
    const db = jsonReadDB();
    return db.reminderCache?.date === date ? db.reminderCache : null;
  }
  const pool = await getMysqlPool();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM reminder_cache WHERE reminder_date = ? LIMIT 1",
    [date]
  );
  const r = rows[0];
  if (!r) return null;
  return {
    date: String(r.reminder_date),
    messageTa: String(r.message_ta),
    messageEn: String(r.message_en),
  };
}

export async function saveReminderCache(
  date: string,
  messageTa: string,
  messageEn: string
): Promise<void> {
  if (!isMySQLEnabled()) {
    const db = jsonReadDB();
    db.reminderCache = { date, messageTa, messageEn };
    jsonWriteDB(db);
    return;
  }
  const pool = await getMysqlPool();
  await pool.query(
    `INSERT INTO reminder_cache (reminder_date, message_ta, message_en)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE message_ta = VALUES(message_ta), message_en = VALUES(message_en)`,
    [date, messageTa, messageEn]
  );
}


export type AppLang = "ta" | "en";

export interface BookChunk {
  id: string;
  pageNumber: number;
  text: string;
  lines: string[];
}

export interface Book {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  language: "ta-IN" | "en-IN";
  pageCount: number;
  chunks: BookChunk[];
  createdAt: string;
  jobId?: string;
}

export interface Citation {
  pageNumber: number;
  snippet: string;
}

export interface QAEntry {
  id: string;
  bookId: string;
  question: string;
  answer: string;
  foundInSource: boolean;
  citations: Citation[];
  createdAt: string;
}

export interface ChatTurnEntry {
  id: string;
  bookId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface DailyLesson {
  id: string;
  bookId: string;
  date: string; // YYYY-MM-DD (IST)
  index: number; // 1, 2, 3
  titleTa: string;
  titleEn: string;
  summaryTa: string;
  summaryEn: string;
  pageNumber: number;
  quizQuestionTa: string;
  quizQuestionEn: string;
  expectedAnswerKey: string;
  hintTa: string;
  completed: boolean;
  userAnswer?: string;
  isCorrect?: boolean;
  xpAwarded?: number;
  prismYesProb?: number;
  prismScore?: number;
  gradedAt?: string;
}

export interface AudioSegment {
  speaker: "rohan" | "ritu";
  nameTa: string;
  nameEn: string;
  text: string;
  audioBase64: string;
  mimeType: string;
}

export interface ProgressState {
  xp: number;
  streak: number;
  lastActiveDate: string | null;
  pagesReadToday: number;
  dailyGoalPages: number;
  completedLessonsTotal: number;
  audioPlayedCount: number;
}

export interface PadiDB {
  books: Book[];
  qaHistory: QAEntry[];
  buddyChats: ChatTurnEntry[];
  lessons: DailyLesson[];
  progress: ProgressState;
  reminderCache?: {
    date: string;
    messageTa: string;
    messageEn: string;
  };
}


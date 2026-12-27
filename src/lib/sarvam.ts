import crypto from "crypto";
import type { BookChunk } from "./types";
import { splitIntoLines } from "./chunker";

const SARVAM_BASE = "https://api.sarvam.ai";

export class SarvamConfigError extends Error {
  status = 503;
  constructor(message?: string) {
    super(
      message ??
        "Sarvam API key illa! .env.local file-la SARVAM_API_KEY set pannunga (Sarvam API key is missing. Set SARVAM_API_KEY in .env.local or Vercel Environment Variables)."
    );
    this.name = "SarvamConfigError";
  }
}

export class SarvamAPIError extends Error {
  status: number;
  details?: string;
  constructor(message: string, status = 502, details?: string) {
    super(message);
    this.name = "SarvamAPIError";
    this.status = status;
    this.details = details;
  }
}

const PLACEHOLDER_KEYS = new Set([
  "",
  "your_sarvam_api_key_here",
  "your_key_here",
  "replace_me",
]);

export function getSarvamApiKey(): string | null {
  const key = (
    process.env.SARVAM_API_KEY ||
    process.env.SARVAM_API_SUBSCRIPTION_KEY ||
    ""
  ).trim();
  if (!key || PLACEHOLDER_KEYS.has(key.toLowerCase())) {
    return null;
  }
  return key;
}

export function requireSarvamApiKey(): string {
  const key = getSarvamApiKey();
  if (!key) {
    throw new SarvamConfigError();
  }
  return key;
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    "api-subscription-key": requireSarvamApiKey(),
    ...extra,
  };
}

async function parseErrorBody(res: Response): Promise<string> {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      return json?.error?.message || json?.message || json?.detail || text.slice(0, 400);
    } catch {
      return text.slice(0, 400);
    }
  } catch {
    return `HTTP ${res.status}`;
  }
}

/**
 * Strip markdown ```json ... ``` fences if a model wraps JSON output.
 */
export function extractJsonFromText<T>(raw: string): T {
  const trimmed = raw.trim();
  // Remove <think>...</think> blocks if any reasoning model outputs them
  const withoutThink = trimmed.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const fenceMatch = withoutThink.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : withoutThink;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const startObj = candidate.indexOf("{");
    const endObj = candidate.lastIndexOf("}");
    if (startObj !== -1 && endObj > startObj) {
      return JSON.parse(candidate.slice(startObj, endObj + 1)) as T;
    }
    const startArr = candidate.indexOf("[");
    const endArr = candidate.lastIndexOf("]");
    if (startArr !== -1 && endArr > startArr) {
      return JSON.parse(candidate.slice(startArr, endArr + 1)) as T;
    }
    throw new Error("Could not parse JSON from model output");
  }
}

// ---------------------------------------------------------------------------
// 1. Document AI (Sarvam Vision) — Parse PDF / Page Photo → Page Chunks
// ---------------------------------------------------------------------------

interface DocAIStartResponse {
  job_id?: string;
  id?: string;
  status?: string;
}

interface DocAIStatusResponse {
  job_id?: string;
  status?: string;
  state?: string;
  job_state?: string;
  error?: string;
  message?: string;
}

function normalizeStatus(data: DocAIStatusResponse): string {
  return String(data.status || data.state || data.job_state || "").toLowerCase();
}

function extractTextFromBlock(block: unknown): string {
  if (!block) return "";
  if (typeof block === "string") return block.trim();
  if (typeof block !== "object") return "";
  const b = block as Record<string, unknown>;
  for (const field of ["text", "content", "markdown", "md", "value"]) {
    if (typeof b[field] === "string" && b[field].trim()) {
      return (b[field] as string).trim();
    }
  }
  if (Array.isArray(b.lines)) {
    return b.lines.map(extractTextFromBlock).filter(Boolean).join("\n");
  }
  return "";
}

function parseDocAIResultsIntoChunks(payload: unknown): BookChunk[] {
  const map = new Map<number, string[]>();

  const addText = (pageNum: number, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const p = Number.isFinite(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;
    const arr = map.get(p) ?? [];
    arr.push(clean);
    map.set(p, arr);
  };

  if (typeof payload === "string") {
    const splitPages = payload.split(/\f|<!--\s*page[:\s]*\d+\s*-->/i).filter((s) => s.trim());
    splitPages.forEach((pText, idx) => addText(idx + 1, pText));
  } else if (payload && typeof payload === "object") {
    const root = payload as Record<string, unknown>;

    // Primary live format from Sarvam Document AI v1: { documents: [{ pages: [{ page_num, blocks: [{ reading_order, text }] }] }] }
    if (Array.isArray(root.documents)) {
      let runningPage = 1;
      for (const docItem of root.documents) {
        if (!docItem || typeof docItem !== "object") continue;
        const docObj = docItem as Record<string, unknown>;
        if (Array.isArray(docObj.pages)) {
          for (const pageObj of docObj.pages) {
            if (!pageObj || typeof pageObj !== "object") continue;
            const pg = pageObj as Record<string, unknown>;
            const rawNum = Number(pg.page_num ?? pg.page_number ?? pg.pageNumber ?? runningPage);
            const pageNum = Number.isFinite(rawNum) && rawNum >= 1 ? rawNum : runningPage;
            runningPage = Math.max(runningPage + 1, pageNum + 1);
            if (Array.isArray(pg.blocks)) {
              const sortedBlocks = [...pg.blocks].sort((a, b) => {
                const ao = Number((a as Record<string, unknown>)?.reading_order ?? 0);
                const bo = Number((b as Record<string, unknown>)?.reading_order ?? 0);
                return ao - bo;
              });
              for (const blk of sortedBlocks) {
                addText(pageNum, extractTextFromBlock(blk));
              }
            } else {
              addText(pageNum, extractTextFromBlock(pg));
            }
          }
        }
      }
      if (map.size > 0) {
        return Array.from(map.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([pageNumber, parts]) => {
            const text = parts.join("\n").trim();
            return {
              id: crypto.randomUUID(),
              pageNumber,
              text,
              lines: splitIntoLines(text),
            };
          })
          .filter((c) => c.text.length > 0);
      }
    }

    // Unwrap common container fields
    const inner =
      (root.results as Record<string, unknown> | unknown[] | undefined) ??
      (root.data as Record<string, unknown> | undefined) ??
      (root.output as Record<string, unknown> | undefined) ??
      root;

    const visitPagesArray = (pages: unknown[]) => {
      pages.forEach((pageObj, idx) => {
        if (!pageObj || typeof pageObj !== "object") {
          if (typeof pageObj === "string") addText(idx + 1, pageObj);
          return;
        }
        const pg = pageObj as Record<string, unknown>;
        const pageNum = Number(pg.page_number ?? pg.pageNumber ?? pg.page_num ?? pg.page ?? idx + 1);
        if (Array.isArray(pg.blocks) && pg.blocks.length > 0) {
          for (const blk of pg.blocks) {
            addText(pageNum, extractTextFromBlock(blk));
          }
        } else if (Array.isArray(pg.elements) && pg.elements.length > 0) {
          for (const el of pg.elements) {
            addText(pageNum, extractTextFromBlock(el));
          }
        } else {
          const direct = extractTextFromBlock(pg);
          if (direct) addText(pageNum, direct);
        }
      });
    };

    if (Array.isArray(inner)) {
      visitPagesArray(inner);
    } else if (inner && typeof inner === "object") {
      const obj = inner as Record<string, unknown>;
      if (Array.isArray(obj.pages)) {
        visitPagesArray(obj.pages);
      } else if (Array.isArray(root.pages)) {
        visitPagesArray(root.pages);
      } else if (Array.isArray(obj.blocks)) {
        for (const blk of obj.blocks) {
          const b = blk as Record<string, unknown>;
          const pageNum = Number(b.page_number ?? b.pageNumber ?? b.page ?? 1);
          addText(pageNum, extractTextFromBlock(b));
        }
      } else if (Array.isArray(root.blocks)) {
        for (const blk of root.blocks) {
          const b = blk as Record<string, unknown>;
          const pageNum = Number(b.page_number ?? b.pageNumber ?? b.page ?? 1);
          addText(pageNum, extractTextFromBlock(b));
        }
      } else {
        const rawText = extractTextFromBlock(obj) || extractTextFromBlock(root);
        if (rawText) {
          const splitPages = rawText
            .split(/\f|<!--\s*page[:\s]*\d+\s*-->/i)
            .filter((s) => s.trim());
          splitPages.forEach((pText, idx) => addText(idx + 1, pText));
        }
      }
    }
  }

  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([pageNumber, parts]) => {
      const text = parts.join("\n\n").trim();
      return {
        id: crypto.randomUUID(),
        pageNumber,
        text,
        lines: splitIntoLines(text),
      };
    })
    .filter((c) => c.text.length > 0);
}

export async function parseDocumentWithSarvamVision(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  language: "ta-IN" | "en-IN";
}): Promise<{ jobId: string; chunks: BookChunk[] }> {
  requireSarvamApiKey();

  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.buffer)], { type: params.mimeType });
  form.append("file", blob, params.filename);
  form.append("language", params.language);
  form.append("output_format", "json");

  const startRes = await fetch(`${SARVAM_BASE}/doc-ai/v1/job/parse`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });

  if (!startRes.ok) {
    const details = await parseErrorBody(startRes);
    throw new SarvamAPIError(
      `Document AI job start aaga mudiyala: ${details}`,
      startRes.status,
      details
    );
  }

  const startData = (await startRes.json()) as DocAIStartResponse;
  const jobId = startData.job_id || startData.id;
  if (!jobId) {
    throw new SarvamAPIError("Document AI response-la job_id illa.", 502, JSON.stringify(startData));
  }

  // Poll until completed (max ~90 seconds)
  const maxAttempts = 45;
  let lastStatus = "";
  for (let i = 0; i < maxAttempts; i++) {
    const statusRes = await fetch(`${SARVAM_BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/status`, {
      method: "GET",
      headers: authHeaders(),
    });

    if (!statusRes.ok) {
      const details = await parseErrorBody(statusRes);
      throw new SarvamAPIError(
        `Document AI status check failed: ${details}`,
        statusRes.status,
        details
      );
    }

    const statusData = (await statusRes.json()) as DocAIStatusResponse;
    lastStatus = normalizeStatus(statusData);

    if (lastStatus === "completed" || lastStatus === "partially_completed" || lastStatus === "done" || lastStatus === "succeeded") {
      break;
    }
    if (lastStatus === "failed" || lastStatus === "error" || lastStatus === "cancelled") {
      throw new SarvamAPIError(
        `Document AI job fail aayiduchu: ${statusData.error || statusData.message || lastStatus}`,
        502
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  if (
    lastStatus !== "completed" &&
    lastStatus !== "partially_completed" &&
    lastStatus !== "done" &&
    lastStatus !== "succeeded"
  ) {
    throw new SarvamAPIError(
      `Document AI innum mudiyala (last status: ${lastStatus || "pending"}). Chinna PDF/photo try pannunga.`,
      504
    );
  }

  // Fetch structured JSON results first
  const resultsRes = await fetch(`${SARVAM_BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/results`, {
    method: "GET",
    headers: authHeaders(),
  });

  if (!resultsRes.ok) {
    const details = await parseErrorBody(resultsRes);
    throw new SarvamAPIError(
      `Document AI results fetch failed: ${details}`,
      resultsRes.status,
      details
    );
  }

  const resultsJson = await resultsRes.json();
  let chunks = parseDocAIResultsIntoChunks(resultsJson);

  // Fallback to markdown view if JSON shape produced zero chunks
  if (chunks.length === 0) {
    const mdRes = await fetch(
      `${SARVAM_BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/results?format=md`,
      {
        method: "GET",
        headers: authHeaders(),
      }
    );
    if (mdRes.ok) {
      const contentType = mdRes.headers.get("content-type") || "";
      const mdPayload = contentType.includes("json") ? await mdRes.json() : await mdRes.text();
      chunks = parseDocAIResultsIntoChunks(mdPayload);
    }
  }

  if (chunks.length === 0) {
    throw new SarvamAPIError(
      "Document AI indha file-la irundhu text extract panna mudiyala. Clear-aana PDF illa page photo upload pannunga.",
      422
    );
  }

  return { jobId, chunks };
}

// ---------------------------------------------------------------------------
// 2. Sarvam 105B — Chat Completions (Grounded Q&A, Lessons, Script, Reminder)
// ---------------------------------------------------------------------------

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function callSarvamChat(params: {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  model?: string;
  reasoningEffort?: "none" | "low" | "medium" | "high";
}): Promise<string> {
  const model = params.model || process.env.SARVAM_CHAT_MODEL || "sarvam-105b";
  const res = await fetch(`${SARVAM_BASE}/v2/chat/completions`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      model,
      messages: params.messages,
      temperature: params.temperature ?? 0.2,
      max_tokens: params.maxTokens ?? 2500,
      // Default to "none" so Sarvam 105B returns fast, crisp JSON without burning tokens on reasoning.
      reasoning_effort: params.reasoningEffort ?? "none",
      stream: false,
    }),
  });

  if (!res.ok) {
    const details = await parseErrorBody(res);
    throw new SarvamAPIError(`Sarvam 105B error: ${details}`, res.status, details);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  };
  const choice = data?.choices?.[0];
  const content = choice?.message?.content?.trim();
  if (!content) {
    throw new SarvamAPIError(
      `Sarvam 105B empty response koduthuchu (finish_reason: ${choice?.finish_reason || "unknown"}).`,
      502
    );
  }
  return content;
}

// ---------------------------------------------------------------------------
// 3. Saaras v4 — Speech-to-Text
// ---------------------------------------------------------------------------

export async function transcribeWithSaaras(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  languageCode?: string;
}): Promise<{ transcript: string; languageCode?: string }> {
  const model = process.env.SARVAM_STT_MODEL || "saaras:v4";
  // Strip codec suffix (e.g. "audio/webm;codecs=opus" -> "audio/webm") required by Saaras REST API
  const cleanMime = (params.mimeType || "audio/webm").split(";")[0].trim().toLowerCase() || "audio/webm";
  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.buffer)], { type: cleanMime });
  form.append("file", blob, params.filename);
  form.append("model", model);
  form.append("language_code", params.languageCode || "unknown");
  form.append("mode", "transcribe");

  const res = await fetch(`${SARVAM_BASE}/speech-to-text`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });

  if (!res.ok) {
    const details = await parseErrorBody(res);
    throw new SarvamAPIError(`Saaras STT error: ${details}`, res.status, details);
  }

  const data = (await res.json()) as { transcript?: string; language_code?: string };
  return {
    transcript: (data.transcript || "").trim(),
    languageCode: data.language_code,
  };
}

// ---------------------------------------------------------------------------
// 4. Bulbul v3 — Text-to-Speech
// ---------------------------------------------------------------------------

export async function synthesizeWithBulbul(params: {
  text: string;
  languageCode?: "ta-IN" | "en-IN" | "kn-IN" | "te-IN" | "hi-IN";
  speaker?: string;
  pace?: number;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const model = process.env.SARVAM_TTS_MODEL || "bulbul:v3";
  const cleanText = params.text.trim().slice(0, 2400);
  if (!cleanText) {
    throw new SarvamAPIError("TTS-ku text empty-a irukku.", 400);
  }

  const res = await fetch(`${SARVAM_BASE}/text-to-speech`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      text: cleanText,
      language_code: params.languageCode || "ta-IN",
      model,
      speaker: params.speaker || "ritu",
      speech_sample_rate: 22050,
      output_audio_codec: "wav",
      pace: params.pace ?? 1.0,
      enable_preprocessing: true,
    }),
  });

  if (!res.ok) {
    const details = await parseErrorBody(res);
    throw new SarvamAPIError(`Bulbul TTS error: ${details}`, res.status, details);
  }

  const data = (await res.json()) as { audios?: string[] };
  const audioBase64 = data?.audios?.[0];
  if (!audioBase64) {
    throw new SarvamAPIError("Bulbul audio return pannala.", 502);
  }
  return { audioBase64, mimeType: "audio/wav" };
}

// ---------------------------------------------------------------------------
// 5. Sarvam Prism — Quiz Grading (System-1 Decisions API)
// ---------------------------------------------------------------------------

export interface PrismGradeResult {
  isCorrect: boolean;
  yesProbability: number;
  score: number; // 0..4 (wrong -> correct)
  label: string;
}

export async function gradeAnswerWithPrism(params: {
  lessonSummary: string;
  question: string;
  expectedAnswer: string;
  userAnswer: string;
}): Promise<PrismGradeResult> {
  const model = process.env.SARVAM_PRISM_MODEL || "sarvam-prism";
  const state = JSON.stringify({
    lesson_context: params.lessonSummary,
    quiz_question: params.question,
    expected_answer_key: params.expectedAnswer,
    student_answer: params.userAnswer,
  });

  const res = await fetch(`${SARVAM_BASE}/v2/systemone`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      model,
      state,
      questions: {
        is_correct: {
          type: "noul",
          instructions:
            "Is the student_answer conceptually correct for the quiz_question based on lesson_context and expected_answer_key? Accept Tamil, English, or Tanglish answers if the meaning matches.",
        },
        grade: {
          type: "score",
          instructions:
            "Grade the student_answer accuracy against expected_answer_key and lesson_context.",
          criteria: ["wrong", "mostly_wrong", "partial", "mostly_correct", "correct"],
        },
      },
    }),
  });

  if (!res.ok) {
    const details = await parseErrorBody(res);
    throw new SarvamAPIError(`Sarvam Prism error: ${details}`, res.status, details);
  }

  const data = (await res.json()) as {
    answers?: {
      is_correct?: { noul?: number };
      grade?: { score?: number };
    };
  };

  const yesProb = Number(data?.answers?.is_correct?.noul ?? 0);
  const score = Number(data?.answers?.grade?.score ?? 0);
  const isCorrect = yesProb >= 0.55 || score >= 2.6;

  let label = "Needs another try";
  if (score >= 3.4) label = "Excellent!";
  else if (score >= 2.6 || yesProb >= 0.55) label = "Correct!";
  else if (score >= 1.6) label = "Almost there!";

  return {
    isCorrect,
    yesProbability: Math.round(yesProb * 1000) / 1000,
    score: Math.round(score * 100) / 100,
    label,
  };
}

// ---------------------------------------------------------------------------
// 6. Mayura v1 — Translate (optional helper)
// ---------------------------------------------------------------------------

export async function translateWithMayura(params: {
  text: string;
  sourceLanguageCode: "ta-IN" | "en-IN" | "auto";
  targetLanguageCode: "ta-IN" | "en-IN";
}): Promise<string> {
  const res = await fetch(`${SARVAM_BASE}/translate`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      input: params.text.slice(0, 950),
      source_language_code: params.sourceLanguageCode,
      target_language_code: params.targetLanguageCode,
      model: "mayura:v1",
      mode: "modern-colloquial",
    }),
  });

  if (!res.ok) {
    const details = await parseErrorBody(res);
    throw new SarvamAPIError(`Mayura translate error: ${details}`, res.status, details);
  }

  const data = (await res.json()) as { translated_text?: string };
  return data.translated_text || "";
}

export function handleRouteError(err: unknown): { body: { error: string; code: string; details?: string }; status: number } {
  if (err instanceof SarvamConfigError) {
    return {
      status: 503,
      body: { error: err.message, code: "MISSING_API_KEY" },
    };
  }
  if (err instanceof SarvamAPIError) {
    return {
      status: err.status >= 400 && err.status < 600 ? err.status : 502,
      body: { error: err.message, code: "SARVAM_API_ERROR", details: err.details },
    };
  }
  const msg = err instanceof Error ? err.message : "Unexpected server error";
  return {
    status: 500,
    body: { error: msg, code: "INTERNAL_ERROR" },
  };
}

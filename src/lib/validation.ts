/**
 * Single source of truth for Sarvam AI model limits & input validation.
 * Shared cleanly across both client UI and server API routes.
 */

export const MODEL_LIMITS = {
  // Document AI (Sarvam Vision Parse) — https://docs.sarvam.ai
  docAi: {
    maxPagesPerBatch: 20,
    maxFileBytes: 100 * 1024 * 1024, // API max is 100 MiB; app caps at 3 MB per file
    appMaxFileBytes: 3 * 1024 * 1024, // 3 MB max per file (local + Vercel, fits under 4.5 MB serverless limit)
    vercelMaxFileBytes: 3 * 1024 * 1024, // 3 MB max per file
    allowedMimeTypes: [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/tiff",
    ] as const,
    allowedExtensions: [".pdf", ".jpg", ".jpeg", ".png", ".tif", ".tiff"] as const,
    maxTitleChars: 120,
  },

  // Saaras v4 (Speech-to-Text REST)
  saaras: {
    maxDurationSeconds: 30,
    minAudioBytes: 800, // reject accidental blank micro-taps
    maxAudioBytes: 4 * 1024 * 1024,
    allowedAudioMimePrefixes: [
      "audio/wav",
      "audio/x-wav",
      "audio/mpeg",
      "audio/mp3",
      "audio/webm",
      "audio/ogg",
      "audio/mp4",
      "audio/x-m4a",
      "audio/aac",
      "audio/flac",
      "audio/opus",
    ] as const,
  },

  // Bulbul v3 (Text-to-Speech REST)
  bulbul: {
    maxChars: 2500,
    allowedLanguages: ["en-IN", "ta-IN", "kn-IN", "te-IN", "hi-IN"] as const,
    allowedSpeakers: ["rohan", "ritu", "ratan", "ishita", "shubh"] as const,
  },

  // Mayura v1 (Translate REST)
  mayura: {
    maxChars: 1000,
    allowedTargetLanguages: ["en-IN", "ta-IN"] as const,
    allowedSourceLanguages: ["en-IN", "ta-IN", "auto"] as const,
  },

  // Sarvam 105B / sarvam-105b-conversations
  chat: {
    maxQuestionChars: 1000,
    maxMessageChars: 1000,
  },

  // Sarvam Prism (Decisions API)
  prism: {
    maxAnswerChars: 500,
  },
} as const;

export const DOC_ACCEPT_ATTR = ".pdf,.jpg,.jpeg,.png,.tif,.tiff";

export function inferDocMimeType(file: { name: string; type: string }): string {
  const t = (file.type || "").toLowerCase().trim();
  if (t === "image/jpg") return "image/jpeg";
  if (
    t === "application/pdf" ||
    t === "image/jpeg" ||
    t === "image/png" ||
    t === "image/tiff"
  ) {
    return t;
  }
  const lower = (file.name || "").toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".tif") || lower.endsWith(".tiff")) return "image/tiff";
  return t || "application/octet-stream";
}

export function validateDocFile(
  file: { name: string; size: number; type: string },
  opts?: { maxBytes?: number }
): { ok: true; mimeType: string } | { ok: false; error: string } {
  const mimeType = inferDocMimeType(file);
  const lower = (file.name || "").toLowerCase();

  // Helpful explicit message for common unsupported formats
  if (mimeType === "image/gif" || lower.endsWith(".gif")) {
    return {
      ok: false,
      error: `${file.name}: GIF files are not supported by Sarvam Vision. Use PDF, JPG, PNG, or TIFF.`,
    };
  }
  if (mimeType === "image/webp" || lower.endsWith(".webp")) {
    return {
      ok: false,
      error: `${file.name}: WebP is not supported by Sarvam Vision. Please convert to PNG or JPG.`,
    };
  }

  const allowed = MODEL_LIMITS.docAi.allowedMimeTypes as readonly string[];
  if (!allowed.includes(mimeType)) {
    return {
      ok: false,
      error: `${file.name}: Unsupported file type. Only PDF, JPG, PNG, or TIFF are allowed.`,
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: `${file.name}: This file is empty (0 bytes).`,
    };
  }

  const maxBytes = opts?.maxBytes ?? MODEL_LIMITS.docAi.appMaxFileBytes;
  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      ok: false,
      error: `${file.name}: File is too big (${(file.size / 1024 / 1024).toFixed(1)} MB). Max allowed is ${maxMb} MB per file.`,
    };
  }

  return { ok: true, mimeType };
}

export function validateAudioFile(file: {
  name: string;
  size: number;
  type: string;
}): { ok: true } | { ok: false; error: string } {
  if (file.size < MODEL_LIMITS.saaras.minAudioBytes) {
    return {
      ok: false,
      error: "Recording is too short. Hold and speak clearly for at least 1 second.",
    };
  }
  if (file.size > MODEL_LIMITS.saaras.maxAudioBytes) {
    return {
      ok: false,
      error: "Audio file is too big (max 4 MB / 30 seconds for Saaras v4).",
    };
  }
  const mime = (file.type || "").toLowerCase().split(";")[0].trim();
  if (mime) {
    const okMime = MODEL_LIMITS.saaras.allowedAudioMimePrefixes.some((p) =>
      mime.startsWith(p)
    );
    if (!okMime) {
      return {
        ok: false,
        error: `Unsupported audio format (${mime}). Use WAV, MP3, WebM, OGG, M4A, or FLAC.`,
      };
    }
  }
  return { ok: true };
}

export function validateTextLength(
  raw: string,
  fieldLabel: string,
  maxChars: number
): { ok: true; value: string } | { ok: false; error: string } {
  const value = raw.trim();
  if (!value) {
    return { ok: false, error: `${fieldLabel} cannot be empty.` };
  }
  if (value.length > maxChars) {
    return {
      ok: false,
      error: `${fieldLabel} is too long (${value.length}/${maxChars} characters max).`,
    };
  }
  return { ok: true, value };
}

export function validateBookTitle(raw: string): string {
  return raw.trim().slice(0, MODEL_LIMITS.docAi.maxTitleChars);
}


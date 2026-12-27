export type VoiceLangCode = "en-IN" | "ta-IN" | "kn-IN" | "te-IN" | "hi-IN";

export interface SupportedLanguage {
  code: VoiceLangCode;
  short: string;
  label: string;
  nativeLabel: string;
  promptName: string;
  fallbackReminder: string;
}

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = [
  {
    code: "en-IN",
    short: "EN",
    label: "English",
    nativeLabel: "English",
    promptName: "simple, warm English",
    fallbackReminder: "Yay! Let's read a fun page today and win a shiny star!",
  },
  {
    code: "ta-IN",
    short: "TA",
    label: "Tamil",
    nativeLabel: "தமிழ்",
    promptName: "natural, warm spoken Tamil",
    fallbackReminder: "இன்று ஒரு ஜாலியான பக்கத்தைப் படித்து நட்சத்திரம் வெல்வோம்!",
  },
  {
    code: "kn-IN",
    short: "KN",
    label: "Kannada",
    nativeLabel: "ಕನ್ನಡ",
    promptName: "natural, warm spoken Kannada",
    fallbackReminder: "ಇಂದು ಒಂದು ಮೋಜಿನ ಪುಟವನ್ನು ಓದಿ ನಕ್ಷತ್ರ ಗೆಲ್ಲೋಣ!",
  },
  {
    code: "te-IN",
    short: "TE",
    label: "Telugu",
    nativeLabel: "తెలుగు",
    promptName: "natural, warm spoken Telugu",
    fallbackReminder: "ఈరోజు ఒక సరదా పేజీ చదివి నక్షత్రం గెలుద్దాం!",
  },
  {
    code: "hi-IN",
    short: "HI",
    label: "Hindi",
    nativeLabel: "हिन्दी",
    promptName: "natural, warm spoken Hindi",
    fallbackReminder: "आज एक मज़ेदार पन्ना पढ़कर चमकता सितारा जीतें!",
  },
] as const;

export function normalizeVoiceLang(raw?: string | null): VoiceLangCode {
  if (raw === "ta" || raw === "ta-IN") return "ta-IN";
  if (raw === "kn" || raw === "kn-IN") return "kn-IN";
  if (raw === "te" || raw === "te-IN") return "te-IN";
  if (raw === "hi" || raw === "hi-IN") return "hi-IN";
  return "en-IN";
}

export function getLanguageMeta(code: VoiceLangCode): SupportedLanguage {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0];
}


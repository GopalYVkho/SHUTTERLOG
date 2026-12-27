import type { AppLang } from "./types";
import type { VoiceLangCode } from "./languages";
import { enStrings, type UIStrings } from "./locales/en";
import { taStrings } from "./locales/ta";
import { knStrings } from "./locales/kn";
import { teStrings } from "./locales/te";
import { hiStrings } from "./locales/hi";

export type { UIStrings };

export const LOCALE_UI: Record<VoiceLangCode, UIStrings> = {
  "en-IN": enStrings,
  "ta-IN": taStrings,
  "kn-IN": knStrings,
  "te-IN": teStrings,
  "hi-IN": hiStrings,
};

export function getUI(code: VoiceLangCode): UIStrings {
  return LOCALE_UI[code] ?? enStrings;
}

export const UI_TEXT: Record<AppLang, UIStrings> = {
  en: enStrings,
  ta: taStrings,
};

export function t(lang: AppLang): UIStrings {
  return UI_TEXT[lang] ?? enStrings;
}

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`
  );
}

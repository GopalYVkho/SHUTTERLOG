import { NextResponse } from "next/server";
import { handleRouteError, synthesizeWithBulbul } from "@/lib/sarvam";
import { normalizeVoiceLang } from "@/lib/languages";
import { MODEL_LIMITS, validateTextLength } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      languageCode?: "ta-IN" | "en-IN";
      speaker?: string;
    };

    const textCheck = validateTextLength(
      String(body.text || ""),
      "Voice text",
      MODEL_LIMITS.bulbul.maxChars
    );
    if (!textCheck.ok) {
      return NextResponse.json({ error: textCheck.error }, { status: 400 });
    }

    const languageCode = normalizeVoiceLang(body.languageCode);
    const allowedSpeakers = MODEL_LIMITS.bulbul.allowedSpeakers as readonly string[];
    const speaker =
      body.speaker && allowedSpeakers.includes(body.speaker) ? body.speaker : "ritu";

    const audio = await synthesizeWithBulbul({
      text: textCheck.value,
      languageCode,
      speaker,
      pace: 1.0,
    });
    return NextResponse.json(audio);
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

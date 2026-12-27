import { NextResponse } from "next/server";
import { handleRouteError, translateWithMayura } from "@/lib/sarvam";
import { MODEL_LIMITS, validateTextLength } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      targetLanguageCode?: "ta-IN" | "en-IN";
      sourceLanguageCode?: "ta-IN" | "en-IN" | "auto";
    };

    const check = validateTextLength(
      String(body.text || ""),
      "Text to translate",
      MODEL_LIMITS.mayura.maxChars
    );
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const targetLanguageCode: "ta-IN" | "en-IN" =
      body.targetLanguageCode === "ta-IN" ? "ta-IN" : "en-IN";
    const sourceLanguageCode: "ta-IN" | "en-IN" | "auto" =
      body.sourceLanguageCode === "ta-IN" || body.sourceLanguageCode === "en-IN"
        ? body.sourceLanguageCode
        : "auto";

    const translatedText = await translateWithMayura({
      text: check.value,
      sourceLanguageCode,
      targetLanguageCode,
    });

    return NextResponse.json({ translatedText });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

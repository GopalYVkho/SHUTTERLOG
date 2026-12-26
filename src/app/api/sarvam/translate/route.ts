import { NextResponse } from "next/server";
import { handleRouteError, translateWithMayura } from "@/lib/sarvam";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      targetLanguageCode?: "ta-IN" | "en-IN";
      sourceLanguageCode?: "ta-IN" | "en-IN" | "auto";
    };

    const text = String(body.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Text empty-a irukku." }, { status: 400 });
    }

    const targetLanguageCode = body.targetLanguageCode === "ta-IN" ? "ta-IN" : "en-IN";
    const sourceLanguageCode = body.sourceLanguageCode || "auto";

    const translatedText = await translateWithMayura({
      text,
      sourceLanguageCode,
      targetLanguageCode,
    });

    return NextResponse.json({ translatedText });
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}


import { NextResponse } from "next/server";
import { handleRouteError, synthesizeWithBulbul } from "@/lib/sarvam";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      languageCode?: "ta-IN" | "en-IN";
      speaker?: string;
    };
    const text = String(body.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Text empty-a irukku." }, { status: 400 });
    }
    const audio = await synthesizeWithBulbul({
      text,
      languageCode: body.languageCode === "ta-IN" ? "ta-IN" : "en-IN",
      speaker: body.speaker || "ritu",
      pace: 1.0,
    });
    return NextResponse.json(audio);
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}


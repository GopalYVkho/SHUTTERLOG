import { NextResponse } from "next/server";
import { handleRouteError, transcribeWithSaaras } from "@/lib/sarvam";
import { validateAudioFile } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawLang = String(formData.get("languageCode") || "unknown");
    const languageCode =
      rawLang === "ta-IN" ||
      rawLang === "en-IN" ||
      rawLang === "kn-IN" ||
      rawLang === "te-IN" ||
      rawLang === "hi-IN"
        ? rawLang
        : "unknown";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No audio file provided." }, { status: 400 });
    }

    const check = validateAudioFile(file);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const cleanMime = (file.type || "audio/webm").split(";")[0].trim().toLowerCase() || "audio/webm";
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await transcribeWithSaaras({
      buffer,
      filename: file.name || "question.webm",
      mimeType: cleanMime,
      languageCode,
    });

    if (!result.transcript) {
      return NextResponse.json(
        { error: "Could not hear clear speech. Please try again." },
        { status: 422 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}

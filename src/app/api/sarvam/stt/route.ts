import { NextResponse } from "next/server";
import { handleRouteError, transcribeWithSaaras } from "@/lib/sarvam";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const languageCode = String(formData.get("languageCode") || "unknown");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Audio file kidaikkala (No audio file provided)." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await transcribeWithSaaras({
      buffer,
      filename: file.name || "question.webm",
      mimeType: file.type || "audio/webm",
      languageCode,
    });

    if (!result.transcript) {
      return NextResponse.json(
        { error: "Voice clear-a kekkala. Thirumba try pannunga (Could not detect speech)." },
        { status: 422 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    const { body, status } = handleRouteError(err);
    return NextResponse.json(body, { status });
  }
}


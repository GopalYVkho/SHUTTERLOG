import { NextResponse } from "next/server";
import { getSarvamApiKey } from "@/lib/sarvam";
import { getStorageMode } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET() {
  const configured = Boolean(getSarvamApiKey());
  return NextResponse.json({
    configured,
    storageMode: getStorageMode(),
  });
}

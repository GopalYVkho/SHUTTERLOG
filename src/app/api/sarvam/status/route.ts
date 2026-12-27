import { NextResponse } from "next/server";
import { getSarvamApiKey } from "@/lib/sarvam";
import { getStorageMode } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const configured = Boolean(getSarvamApiKey());
  return NextResponse.json(
    { configured, storageMode: getStorageMode() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

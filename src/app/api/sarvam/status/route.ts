import { NextResponse } from "next/server";
import { getSarvamApiKey } from "@/lib/sarvam";

export async function GET() {
  const configured = Boolean(getSarvamApiKey());
  return NextResponse.json({
    configured,
    storageMode: process.env.VERCEL ? "vercel-tmp" : "local-json",
  });
}


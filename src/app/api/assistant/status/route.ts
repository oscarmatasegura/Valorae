import { NextResponse } from "next/server";

export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const defaultModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  return NextResponse.json({ configured, defaultModel });
}

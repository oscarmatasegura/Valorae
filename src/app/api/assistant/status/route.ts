import { NextResponse } from "next/server";

function envInt(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const defaultModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const rateLimit = {
    perHour: envInt("AI_RATE_LIMIT_PER_HOUR", 20),
    dailyGlobal: envInt("AI_DAILY_GLOBAL_LIMIT", 150),
  };
  return NextResponse.json({ configured, defaultModel, rateLimit });
}

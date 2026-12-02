import { NextResponse } from "next/server";
import { healthCheck } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Healthcheck para uptime monitor / debug de deploy. */
export async function GET() {
  const db = await healthCheck();
  return NextResponse.json(
    { ok: db, db: db ? "up" : "down", driver: process.env.DATABASE_URL ? "postgres" : "file" },
    { status: db ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}

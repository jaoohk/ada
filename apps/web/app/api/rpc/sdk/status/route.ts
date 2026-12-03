import { NextResponse } from "next/server";
import { readSession } from "@/lib/session";
import { kvGet } from "@/lib/store";
import { sdkServiceConfigured, sdkServiceStatus } from "@/lib/sdk-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ authorized: false }, { status: 401 });

  const stored = await kvGet<{ accessToken?: string }>(`sdk-token:${session.uid}`);
  if (!stored?.accessToken) {
    return NextResponse.json({ authorized: false, configured: sdkServiceConfigured() });
  }
  if (!sdkServiceConfigured()) {
    return NextResponse.json({ authorized: true, configured: false, connected: false, ready: false });
  }

  const status = await sdkServiceStatus(session.uid);
  return NextResponse.json({
    authorized: true,
    configured: true,
    connected: status?.connected ?? false,
    ready: status?.ready ?? false,
    name: status?.name ?? null,
    type: status?.type ?? null,
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { readSession } from "@/lib/session";
import { getPresence, kvSet } from "@/lib/store";
import { publishToService } from "@/lib/sdk-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await readSession();
  if (!session) {
    return NextResponse.redirect(new URL("/api/auth/login?next=/dashboard/tools/rpc", req.nextUrl.origin));
  }

  const params = req.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const jar = await cookies();
  const savedState = jar.get("ada_sdk_state")?.value;
  const verifier = jar.get("ada_sdk_verifier")?.value;
  jar.delete("ada_sdk_state");
  jar.delete("ada_sdk_verifier");

  if (params.get("error")) {
    return NextResponse.redirect(new URL(`/dashboard/tools/rpc?sdk=denied`, req.nextUrl.origin));
  }
  if (!code || !state || !savedState || state !== savedState || !verifier) {
    return NextResponse.redirect(new URL("/dashboard/tools/rpc?sdk=invalid_state", req.nextUrl.origin));
  }

  const clientId = process.env.DISCORD_RPC_CLIENT_ID ?? process.env.DISCORD_CLIENT_ID ?? "";
  const clientSecret = process.env.DISCORD_RPC_CLIENT_SECRET ?? process.env.DISCORD_CLIENT_SECRET ?? "";
  if (!clientId || !clientSecret) {
    const missing = !clientId ? "client_id" : "client_secret";
    return NextResponse.redirect(
      new URL(`/dashboard/tools/rpc?sdk=not_configured&missing=${missing}`, req.nextUrl.origin),
    );
  }

  const origin = (process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin).replace(/\/$/, "");
  const redirectUri = `${origin}/api/rpc/sdk/callback`;

  try {
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    });
    const token = (await tokenRes.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };
    if (!tokenRes.ok || !token.access_token) {
      return NextResponse.redirect(new URL("/dashboard/tools/rpc?sdk=exchange_failed", req.nextUrl.origin));
    }

    await kvSet(`sdk-token:${session.uid}`, {
      accessToken: token.access_token,
      refreshToken: token.refresh_token ?? "",
      expiresAt: Date.now() + (token.expires_in ?? 604800) * 1000,
      scope: token.scope ?? "",
    });

    const presence = await getPresence(session.uid);
    try {
      await publishToService(session.uid, token.access_token, presence);
      return NextResponse.redirect(new URL("/dashboard/tools/rpc?sdk=authorized", req.nextUrl.origin));
    } catch {
      return NextResponse.redirect(new URL("/dashboard/tools/rpc?sdk=authorized_nopublish", req.nextUrl.origin));
    }
  } catch {
    return NextResponse.redirect(new URL("/dashboard/tools/rpc?sdk=exchange_failed", req.nextUrl.origin));
  }
}

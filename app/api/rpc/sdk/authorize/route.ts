import { NextResponse, type NextRequest } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Inicia o OAuth do Discord Social SDK (openid sdk.social_layer_presence identify). */
export async function GET(req: NextRequest) {
  const session = await readSession();
  if (!session) {
    return NextResponse.redirect(new URL("/api/auth/login?next=/dashboard/tools/rpc", req.nextUrl.origin));
  }

  const clientId = process.env.DISCORD_RPC_CLIENT_ID ?? process.env.DISCORD_CLIENT_ID ?? "";
  if (!clientId) {
    return NextResponse.redirect(new URL("/dashboard/tools/rpc?sdk=not_configured", req.nextUrl.origin));
  }

  const origin = (process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin).replace(/\/$/, "");
  const redirectUri = `${origin}/api/rpc/sdk/callback`;
  const state = randomBytes(16).toString("hex");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const jar = await cookies();
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  };
  jar.set("ada_sdk_state", state, cookieOptions);
  jar.set("ada_sdk_verifier", verifier, cookieOptions);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid sdk.social_layer_presence identify",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "consent",
  });

  return NextResponse.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
}

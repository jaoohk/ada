import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { authorizeUrl } from "@/lib/discord";
import { newOAuthState, setOAuthState } from "@/lib/session";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const isLink = params.get("link") === "1";
  const next = params.get("next") ?? (isLink ? "/dashboard/tools/accounts" : "/dashboard");
  const clientId = process.env.DISCORD_CLIENT_ID ?? "";

  if (!clientId || /^0+$/.test(clientId)) {
    return NextResponse.redirect(new URL("/?oauth_error=not_configured", req.nextUrl.origin));
  }

  if (isLink) {
    (await cookies()).set("ada_oauth_link", "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
  }

  const state = newOAuthState();
  const verifier = newOAuthState() + newOAuthState(); // 64 hex chars (PKCE)
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  await setOAuthState(state, next.startsWith("/") ? next : "/dashboard", verifier);

  try {
    return NextResponse.redirect(authorizeUrl(state, challenge));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "configuração inválida" },
      { status: 500 },
    );
  }
}

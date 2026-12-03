import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { avatarUrl, exchangeCode, getGuilds, getMe } from "@/lib/discord";
import { consumeOAuthState, readSession, setSession } from "@/lib/session";
import { linkAccount, upsertUser } from "@/lib/store";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const { state, next, verifier } = await consumeOAuthState();

  // O usuário clicou em "Cancelar" na tela de autorização do Discord.
  if (params.get("error")) {
    const reason = params.get("error_description") ?? params.get("error");
    return NextResponse.redirect(
      new URL(`/?oauth_error=${encodeURIComponent(params.get("error") ?? "unknown")}&reason=${encodeURIComponent(reason ?? "")}`, req.nextUrl.origin),
    );
  }

  const code = params.get("code");
  if (!code) {
    return NextResponse.redirect(new URL("/?oauth_error=missing_code", req.nextUrl.origin));
  }
  if (!state || params.get("state") !== state) {
    return NextResponse.redirect(new URL("/?oauth_error=invalid_state", req.nextUrl.origin));
  }

  try {
    const tokens = await exchangeCode(code, verifier);
    const [me, guilds] = await Promise.all([getMe(tokens.access_token), getGuilds(tokens.access_token)]);

    const row = {
      id: me.id,
      username: me.username,
      globalName: me.global_name,
      avatar: me.avatar,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiresAt: Date.now() + tokens.expires_in * 1000,
      scope: tokens.scope,
      guilds,
      createdAt: new Date().toISOString(),
    };

    const jar = await cookies();
    const linking = jar.get("ada_oauth_link")?.value === "1";
    jar.delete("ada_oauth_link");

    if (linking) {
      const current = await readSession();
      if (current && current.uid !== me.id) {
        await upsertUser(row);
        await linkAccount(current.uid, me.id);
        return NextResponse.redirect(new URL("/dashboard/tools/accounts", req.nextUrl.origin));
      }
    }

    await upsertUser(row);

    await setSession({
      uid: me.id,
      username: me.username,
      avatar: avatarUrl(me, 64),
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    return NextResponse.redirect(new URL(next, req.nextUrl.origin));
  } catch (error) {
    console.error("[oauth] callback falhou", error);
    return NextResponse.redirect(new URL("/?oauth_error=callback_failed", req.nextUrl.origin));
  }
}

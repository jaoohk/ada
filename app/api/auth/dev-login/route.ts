import { NextResponse, type NextRequest } from "next/server";
import { setSession } from "@/lib/session";

/**
 * Login de demonstração para desenvolvimento local, sem app no portal do Discord.
 * Nunca existe em produção: o build de produção não expõe esta rota.
 */
export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "desativado em produção" }, { status: 404 });
  }

  const next = req.nextUrl.searchParams.get("next") ?? "/dashboard";
  await setSession({
    uid: "123456789012345678",
    username: "demo",
    avatar: null,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  return NextResponse.redirect(new URL(next.startsWith("/") ? next : "/dashboard", req.nextUrl.origin));
}

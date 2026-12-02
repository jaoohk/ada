import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const SESSION_COOKIE = "ada_session";
const STATE_COOKIE = "ada_oauth_state";
const NEXT_COOKIE = "ada_oauth_next";
const PKCE_COOKIE = "ada_oauth_pkce";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 dias

export type Session = {
  uid: string;
  username: string;
  avatar: string | null;
  exp: number;
};

let warned = false;

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 16) return value;

  // Conveniência de dev: sem SESSION_SECRET a sessão usa um segredo fixo e público.
  // Determinístico de propósito — o Turbopack carrega este módulo em grafos separados.
  if (process.env.NODE_ENV !== "production") {
    if (!warned) {
      warned = true;
      console.warn("[session] SESSION_SECRET ausente — usando segredo de dev (não use em produção).");
    }
    return createHash("sha256").update("ada-dev-only").digest("hex");
  }

  throw new Error("SESSION_SECRET ausente ou curto demais (use >= 32 bytes).");
}

const b64url = (input: string | Buffer) =>
  Buffer.from(input).toString("base64url");

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function encodeSession(session: Session): string {
  const body = b64url(JSON.stringify(session));
  return `${body}.${sign(body)}`;
}

export function decodeSession(raw: string | undefined): Session | null {
  if (!raw) return null;
  const [body, mac] = raw.split(".");
  if (!body || !mac) return null;

  const expected = sign(body);
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString()) as Session;
    if (!parsed?.uid || typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

const baseCookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function setSession(session: Session): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, encodeSession(session), { ...baseCookie, maxAge: MAX_AGE });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function readSession(): Promise<Session | null> {
  return decodeSession((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Para Server Components / layouts do dashboard. */
export async function requireSession(nextPath = "/dashboard"): Promise<Session> {
  const session = await readSession();
  if (!session) {
    redirect(`/api/auth/login?next=${encodeURIComponent(nextPath)}`);
  }
  return session;
}

export async function setOAuthState(state: string, next: string, verifier = ""): Promise<void> {
  const jar = await cookies();
  jar.set(STATE_COOKIE, state, { ...baseCookie, maxAge: 600 });
  jar.set(NEXT_COOKIE, next, { ...baseCookie, maxAge: 600 });
  if (verifier) jar.set(PKCE_COOKIE, verifier, { ...baseCookie, maxAge: 600 });
}

export async function consumeOAuthState(): Promise<{ state: string; next: string; verifier: string }> {
  const jar = await cookies();
  const state = jar.get(STATE_COOKIE)?.value ?? "";
  const next = jar.get(NEXT_COOKIE)?.value ?? "/dashboard";
  const verifier = jar.get(PKCE_COOKIE)?.value ?? "";
  jar.delete(STATE_COOKIE);
  jar.delete(NEXT_COOKIE);
  jar.delete(PKCE_COOKIE);
  return { state, next: next.startsWith("/") ? next : "/dashboard", verifier };
}

export function newOAuthState(): string {
  return randomBytes(16).toString("hex");
}



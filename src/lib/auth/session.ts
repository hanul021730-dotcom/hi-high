// 운영진 세션 쿠키 (FN-A01 · A02). jose만 쓰므로 proxy(edge)에서도 import할 수 있다 — server-only 금지.
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "hh_admin";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 90; // 90일

export type SessionClaims = { role: "admin"; pv: string };

function key(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

/** base64 해시 문자열 → 평문 bcrypt 해시. 형식이 아니면 null. */
export function decodeHash(hashB64: string | undefined): string | null {
  if (!hashB64) return null;
  try {
    const decoded = atob(hashB64).trim();
    return decoded.startsWith("$2") ? decoded : null;
  } catch {
    return null;
  }
}

/** 비밀번호 버전(pv): 해시의 sha256 앞 12자. 비밀번호를 바꾸면 모든 세션이 무효가 된다. Web Crypto라 edge에서도 동작. */
export async function passwordVersionOf(hashB64: string | undefined): Promise<string> {
  const data = new TextEncoder().encode(decodeHash(hashB64) ?? "");
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 12);
}

export async function signSession(secret: string, claims: SessionClaims): Promise<string> {
  return new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${SESSION_MAX_AGE}s`).sign(key(secret));
}

/** 서명 · 만료 · 비밀번호 버전(pv)이 모두 맞을 때만 세션으로 인정. */
export async function verifySession(token: string | undefined, secret: string | undefined, currentPv: string): Promise<SessionClaims | null> {
  if (!token || !secret) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    if (payload["role"] !== "admin" || payload["pv"] !== currentPv) return null;
    return { role: "admin", pv: currentPv };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};

/** 로그인 후 돌아갈 경로: /admin으로 시작하는 상대 경로만 허용 (DEV-01 §11). */
export function safeNextPath(value: unknown): string {
  const s = typeof value === "string" ? value : "";
  return /^\/admin(\/[A-Za-z0-9_\-/?=&%]*)?$/.test(s) && !s.startsWith("/admin/login") ? s : "/admin/activities";
}

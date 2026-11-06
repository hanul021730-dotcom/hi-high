import "server-only";
// 서버 액션 · 운영진 페이지의 첫 줄. proxy만 믿지 않는다 (CLAUDE.md 4).
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import type { ActionResult } from "@/lib/types";
import { passwordVersion } from "./password";
import { SESSION_COOKIE, verifySession } from "./session";

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const claims = await verifySession(token, env().SESSION_SECRET, await passwordVersion());
  return claims !== null;
}

export async function requireAdmin(): Promise<ActionResult> {
  if (await isAdmin()) return { ok: true };
  return { ok: false, code: "UNAUTHORIZED", message: "다시 로그인해 주세요." };
}

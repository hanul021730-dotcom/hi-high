import "server-only";
// 공용 비밀번호 검증 (ADR-06, FN-A01). 해시는 base64로 환경변수에 보관(API 명세서 §6).
import bcrypt from "bcryptjs";
import { env, isAuthConfigured } from "@/lib/env";
import { decodeHash, passwordVersionOf } from "./session";

/** 현재 비밀번호 버전. 쿠키의 pv와 비교한다. */
export function passwordVersion(): Promise<string> {
  return passwordVersionOf(env().ADMIN_PASSWORD_HASH_B64);
}

export async function verifyPassword(candidate: string): Promise<boolean> {
  if (!isAuthConfigured()) return false;
  const hash = decodeHash(env().ADMIN_PASSWORD_HASH_B64);
  if (!hash) return false;
  return bcrypt.compare(candidate, hash);
}

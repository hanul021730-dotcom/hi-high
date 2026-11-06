import "server-only";
// 지원서 접수표 (FN-P15a): 1단계(검증 · 업로드 주소 발급)에서 서버가 서명해 주고, 3단계(접수 기록)에서 다시 받아 확인한다.
// 브라우저가 이름 · 연락처 · 파일 위치를 중간에 바꿔치기하지 못하게 하는 용도다. 운영진 세션과 섞이지 않도록 키를 따로 파생하고 aud를 건다.
import { jwtVerify, SignJWT } from "jose";
import { env } from "@/lib/env";

const AUDIENCE = "recruit-application";
export const TICKET_TTL_SECONDS = 15 * 60;

export type ApplicationTicket = { term: string; name: string; contact: string; key: string; size: number };

function ticketKey(): Uint8Array {
  const secret = env().SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET이 없어 접수표를 만들 수 없어요");
  return new TextEncoder().encode(`recruit-ticket:${secret}`);
}

export async function signTicket(ticket: ApplicationTicket): Promise<string> {
  return new SignJWT({ ...ticket }).setProtectedHeader({ alg: "HS256" }).setAudience(AUDIENCE).setIssuedAt().setExpirationTime(`${TICKET_TTL_SECONDS}s`).sign(ticketKey());
}

/** 서명 · 만료 · 용도(aud) · 필드 형식이 모두 맞을 때만 돌려준다. */
export async function verifyTicket(token: unknown): Promise<ApplicationTicket | null> {
  if (typeof token !== "string" || token.length > 2000) return null;
  try {
    const { payload } = await jwtVerify(token, ticketKey(), { algorithms: ["HS256"], audience: AUDIENCE });
    const { term, name, contact, key, size } = payload as Record<string, unknown>;
    if (typeof term !== "string" || typeof name !== "string" || typeof contact !== "string" || typeof key !== "string" || typeof size !== "number") return null;
    if (!term || !name || !contact || !key || !Number.isFinite(size) || size <= 0) return null;
    return { term, name, contact, key, size };
  } catch {
    return null;
  }
}

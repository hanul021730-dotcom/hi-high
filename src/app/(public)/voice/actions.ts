"use server";
// FN-P16 한마디 제출 — 인증 없는 쓰기. 봇 방지: ① honeypot ② 쿠키 1분 1건 ③ IP 10분 5건 ④ 전체 하루 500건. 이름 · IP는 저장하지 않는다.
import { cookies, headers } from "next/headers";
import { invalidate, TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { getSiteConfig } from "@/lib/repo/config";
import { appendVoice } from "@/lib/repo/voices";
import { VOICE_COOKIE, VoiceInputSchema, type VoiceScope } from "@/lib/schemas/voice";
import type { ActionResult } from "@/lib/types";

const ipLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 });
const dailyLimiter = createRateLimiter({ windowMs: 24 * 60 * 60_000, max: 500 });

export type VoiceActionState = ActionResult<{ id: string; scope: VoiceScope }> | null;

export async function submitVoiceAction(input: unknown): Promise<ActionResult<{ id: string; scope: VoiceScope }>> {
  const record = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const scopeGuess: VoiceScope = record.scope === "public" ? "public" : "staff";
  // ① honeypot: 값이 있으면 저장하지 않고 성공처럼 응답
  if (String(record.website ?? "") !== "") return { ok: true, data: { id: "V-00000000-0000", scope: scopeGuess } };

  const config = await getSiteConfig();
  if (!config.voice_on) return { ok: false, code: "VALIDATION", message: "지금은 한마디를 받지 않아요." };

  const jar = await cookies();
  if (jar.get(VOICE_COOKIE)) return { ok: false, code: "CONFLICT", message: "잠시 후 다시 남겨 주세요 (1분)." };
  if (!ipLimiter.hit(clientIp(await headers())) || !dailyLimiter.hit("all")) return { ok: false, code: "CONFLICT", message: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요." };

  const parsed = VoiceInputSchema.safeParse({ kind: record.kind, scope: record.scope, body: record.body });
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "지금은 예시 데이터 모드라 한마디를 저장할 수 없어요." };

  try {
    const { id } = await appendVoice(parsed.data);
    jar.set(VOICE_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/voice", maxAge: 60, secure: process.env.NODE_ENV === "production" });
    if (parsed.data.scope === "public") invalidate(TAGS.voices);
    return { ok: true, data: { id, scope: parsed.data.scope } };
  } catch (error) {
    console.warn("[action:submitVoice]", error instanceof Error ? error.message : error);
    return { ok: false, code: "UPSTREAM", message: "잠시 후 다시 시도해 주세요." };
  }
}

/** VoiceForm(useActionState)용 어댑터. */
export async function submitVoiceFormAction(_prev: VoiceActionState, formData: FormData): Promise<VoiceActionState> {
  return submitVoiceAction({ kind: formData.get("kind"), scope: formData.get("scope"), body: formData.get("body"), website: formData.get("website") });
}

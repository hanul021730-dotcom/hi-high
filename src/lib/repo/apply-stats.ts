import "server-only";
// 신청 사이트(hihigh-apply) 기수별 활동 신청 합계 읽기 (FN-A19a, BL-83). 쓰기 없음 · 저장 안 함(운영진 화면).
// GET {APPLY_STATS_API_BASE}/stats/seasons — 기수별 숫자만 오는 공개 주소. 주소가 없으면 null(화면이 '연결 전'으로 보여 준다).
import { SeasonStatsSchema, type SeasonStats } from "@/lib/apply-stats";
import { NO_STORE } from "@/lib/cache";
import { env } from "@/lib/env";

export type SeasonStatsResult = { ok: true; stats: SeasonStats } | { ok: false; reason: "not-configured" | "unavailable" };

export async function getApplySeasonStats(): Promise<SeasonStatsResult> {
  const base = env().APPLY_STATS_API_BASE;
  if (!base) return { ok: false, reason: "not-configured" };
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/stats/seasons`, { ...NO_STORE, signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const parsed = SeasonStatsSchema.safeParse(await res.json());
    if (!parsed.success) throw new Error("응답 형식이 달라요");
    return { ok: true, stats: parsed.data };
  } catch (error) {
    console.warn("[repo:apply-stats] read failed", { error: error instanceof Error ? error.message : error });
    return { ok: false, reason: "unavailable" };
  }
}

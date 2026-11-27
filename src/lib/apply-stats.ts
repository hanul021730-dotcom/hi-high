// FN-A19a 기수별 활동 신청 추이 (BL-83): 신청 사이트 GET /stats/seasons 응답 검사 · 막대 · 요약 문구. 순수 함수(테스트 대상).
import { z } from "zod";

export const SeasonStatsSchema = z.object({
  season: z.number().int().min(1).max(999),
  current: z.number().int().min(0),
  history: z.array(z.object({ season: z.number().int().min(1).max(999), total: z.number().int().min(0) })).max(999),
});

export type SeasonStats = z.infer<typeof SeasonStatsSchema>;
export type SeasonPoint = { season: number; total: number; live: boolean };

/** 그래프에 그릴 기수(오래된 → 최근, 마지막이 진행 중인 기수). 최근 max개만. */
export function seasonPoints(stats: SeasonStats, max = 10): SeasonPoint[] {
  const past = stats.history.filter((h) => h.season < stats.season).sort((a, b) => a.season - b.season);
  return [...past.map((h) => ({ season: h.season, total: h.total, live: false })), { season: stats.season, total: stats.current, live: true }].slice(-max);
}

/** "13기 진행 중 312건 · 12기 518건의 60%" — 바로 앞 기수가 없으면 앞부분만. */
export function seasonSummary(stats: SeasonStats): string {
  const head = `${stats.season}기 진행 중 ${stats.current.toLocaleString("ko-KR")}건`;
  const prev = stats.history.find((h) => h.season === stats.season - 1);
  if (!prev) return head;
  const pct = prev.total > 0 ? `의 ${Math.round((stats.current / prev.total) * 100)}%` : "";
  return `${head} · ${prev.season}기 ${prev.total.toLocaleString("ko-KR")}건${pct}`;
}

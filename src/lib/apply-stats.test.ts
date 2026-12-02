import { describe, expect, it } from "vitest";
import { SeasonStatsSchema, seasonPoints, seasonSummary } from "./apply-stats";

const stats = { season: 13, current: 312, history: [{ season: 12, total: 518 }, { season: 11, total: 430 }] };

describe("기수별 활동 신청 추이 (FN-A19a)", () => {
  it("지난 기수를 오래된 순으로, 마지막에 진행 중인 기수", () => {
    expect(seasonPoints(stats)).toEqual([
      { season: 11, total: 430, live: false },
      { season: 12, total: 518, live: false },
      { season: 13, total: 312, live: true },
    ]);
  });
  it("최근 max개만, 지금 기수 이후 기록은 뺀다", () => {
    const many = { season: 20, current: 5, history: [...Array.from({ length: 12 }, (_, i) => ({ season: i + 8, total: 100 })), { season: 21, total: 9 }] };
    const p = seasonPoints(many, 10);
    expect(p).toHaveLength(10);
    expect(p.at(0)?.season).toBe(11);
    expect(p.at(-1)).toEqual({ season: 20, total: 5, live: true });
  });
  it("요약: 바로 앞 기수 대비 %", () => {
    expect(seasonSummary(stats)).toBe("13기 진행 중 312건 · 12기 518건의 60%");
    expect(seasonSummary({ season: 13, current: 3, history: [] })).toBe("13기 진행 중 3건");
    expect(seasonSummary({ season: 13, current: 3, history: [{ season: 12, total: 0 }] })).toBe("13기 진행 중 3건 · 12기 0건");
  });
  it("응답 형식이 다르면 거절", () => {
    expect(SeasonStatsSchema.safeParse({ season: "13", current: 1, history: [] }).success).toBe(false);
    expect(SeasonStatsSchema.safeParse(stats).success).toBe(true);
  });
});

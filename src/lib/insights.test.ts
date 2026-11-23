// TC-37 인사이트 묶음 계산 (FN-A19)
import { describe, expect, it } from "vitest";
import { availableYears, compareText, delta, lastMonths, mergeTermCounts, monthlyStats, monthsOfYear, periodSummary, shortNumber } from "./insights";
import { formatApplicantCounts, InsightDayRowSchema, InsightPostRowSchema, parseApplicantCounts } from "./schemas/insights";
import type { InsightPost } from "./schemas/insights";

const post = (id: string, postedAt: string, likes: number | null, views: number | null): InsightPost => ({ id, postedAt, permalink: "", likes, comments: 1, views, reach: null, saves: null, shares: null });

describe("lastMonths", () => {
  it("해를 넘겨 오래된 달부터", () => {
    expect(lastMonths("2026-02", 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});

describe("monthlyStats", () => {
  const posts = [post("a", "2026-10-03", 40, 900), post("b", "2026-10-20", 60, null), post("c", "2026-11-01", 10, 300)];
  const days = [
    { date: "2026-11-02", followers: 1210, views: 500, reach: 300, interactions: 20 },
    { date: "2026-11-01", followers: 1200, views: 400, reach: 250, interactions: 10 },
  ];
  const [oct, nov] = monthlyStats(posts, days, ["2026-10", "2026-11"]);

  it("게시물은 올린 달로 묶어 좋아요 · 조회수를 더한다(빈 조회수는 빼고)", () => {
    expect(oct).toMatchObject({ posts: 2, likes: 100, comments: 2, postViews: 900, accountViews: null, followers: null, recordedDays: 0 });
  });
  it("팔로워는 그 달 마지막 날 값, 계정 조회수는 날마다 더한다", () => {
    expect(nov).toMatchObject({ posts: 1, likes: 10, postViews: 300, accountViews: 900, followers: 1210, recordedDays: 2 });
  });
});

describe("mergeTermCounts", () => {
  it("설정값이 시트보다 우선, 숫자 기수만, 기수 순서", () => {
    expect(mergeTermCounts({ "10": 148, "12": 137 }, { "12": 3, "13": 160, test: 1 })).toEqual([
      { term: "10", count: 148, source: "config" },
      { term: "12", count: 137, source: "config" },
      { term: "13", count: 160, source: "sheet" },
    ]);
  });
});

describe("compareText", () => {
  it("배수 · 차이", () => {
    expect(compareText(137, 152)).toBe("0.90배 · 15명 적어요");
    expect(compareText(160, 137)).toBe("1.17배 · 23명 많아요");
    expect(compareText(5, 0)).toBe("5명 많아요");
    expect(compareText(10, 10)).toBe("같아요");
  });
  it("delta는 한쪽이 없으면 null", () => {
    expect(delta(10, null)).toBeNull();
    expect(delta(10, 7)).toBe(3);
  });
  it("shortNumber", () => {
    expect(shortNumber(1234)).toBe("1,234");
    expect(shortNumber(12500)).toBe("1.3만");
  });
});

describe("parseApplicantCounts", () => {
  it("여러 적는 방식을 받는다", () => {
    expect(parseApplicantCounts("10:148, 11기 152명\n12 = 137")).toEqual({ ok: true, counts: { "10": 148, "11": 152, "12": 137 } });
    expect(parseApplicantCounts("")).toEqual({ ok: true, counts: {} });
  });
  it("못 읽는 조각은 에러", () => {
    expect(parseApplicantCounts("10:148, 열한기 152").ok).toBe(false);
  });
  it("저장 형식은 기수 순서", () => {
    expect(formatApplicantCounts({ "12": 137, "9": 100, "10": 148 })).toBe("9:100, 10:148, 12:137");
  });
});

describe("시트 행 스키마", () => {
  it("숫자 셀의 쉼표 · 빈칸", () => {
    expect(InsightDayRowSchema.parse({ date: "2026-11-01", followers: "1,210", views: "", reach: "x" })).toMatchObject({ followers: 1210, views: null, reach: null, interactions: null });
  });
  it("날짜가 이상하면 실패", () => {
    expect(InsightPostRowSchema.safeParse({ id: "1", posted_at: "11/01" }).success).toBe(false);
  });
});

describe("연도 보기", () => {
  const posts = [post("a", "2025-12-30", 5, 100), post("b", "2026-03-01", 7, null), post("c", "2026-11-02", 3, 50)];
  const days = [
    { date: "2026-11-20", followers: 190, views: 1, reach: null, interactions: null },
    { date: "2026-11-19", followers: 188, views: 2, reach: null, interactions: null },
  ];
  it("기록이 있는 해 + 올해, 최근 해가 앞", () => {
    expect(availableYears(posts, days, "2027")).toEqual(["2027", "2026", "2025"]);
  });
  it("1~12월", () => {
    expect(monthsOfYear("2026")).toHaveLength(12);
    expect(monthsOfYear("2026")[0]).toBe("2026-01");
    expect(monthsOfYear("2026")[11]).toBe("2026-12");
  });
  it("기간 합계와 팔로워 처음 → 마지막", () => {
    const stats = monthlyStats(posts, days, monthsOfYear("2026"));
    expect(periodSummary(stats, days)).toEqual({ posts: 2, likes: 10, postViews: 50, followersFrom: 188, followersTo: 190 });
  });
});

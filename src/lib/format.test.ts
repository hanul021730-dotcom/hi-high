import { describe, expect, it } from "vitest";
import { formatKoreanDate, formatShortDate, formatWon, parseDate, shiftMonth, todayKST, toParagraphs, weekdayOf, toExcerpt } from "./format";

describe("format", () => {
  it("요일과 한국어 날짜", () => {
    expect(weekdayOf("2026-10-02")).toBe("금");
    expect(formatKoreanDate("2026-10-02")).toBe("2026년 10월 2일 (금)");
    expect(formatShortDate("2026-10-02")).toBe("10.02 (금)");
  });

  it("형식이 아닌 날짜는 그대로 돌려준다", () => {
    expect(parseDate("2026/10/02")).toBeNull();
    expect(formatKoreanDate("미정")).toBe("미정");
  });

  it("금액", () => {
    expect(formatWon(3107447)).toBe("3,107,447원");
    expect(formatWon(0)).toBe("0원");
  });

  it("서울 기준 오늘 (UTC 자정 직전은 서울에선 다음 날)", () => {
    expect(todayKST(new Date("2026-10-02T15:30:00Z"))).toBe("2026-10-03");
    expect(todayKST(new Date("2026-10-02T14:30:00Z"))).toBe("2026-10-02");
  });

  it("달 이동", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });

  it("문단 분리", () => {
    expect(toParagraphs("첫 문단\n줄바꿈\n\n둘째 문단\r\n\r\n\n셋째")).toEqual(["첫 문단\n줄바꿈", "둘째 문단", "셋째"]);
  });
});

describe("toExcerpt", () => {
  it("줄바꿈 · 연속 공백을 하나로 접는다", () => {
    expect(toExcerpt("첫 줄.\n\n둘째   줄.")).toBe("첫 줄. 둘째 줄.");
  });
  it("max자를 넘으면 자르고 …을 붙인다", () => {
    expect(toExcerpt("가".repeat(130))).toBe("가".repeat(120) + "…");
    expect(toExcerpt("짧은 글", 120)).toBe("짧은 글");
  });
});

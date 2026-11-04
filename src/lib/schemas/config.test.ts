import { describe, expect, it } from "vitest";
import { parseTermCounts, SettingsInputSchema } from "./config";

describe("parseTermCounts", () => {
  it("1기부터 숫자 배열로 읽는다", () => {
    expect(parseTermCounts("38, 57,97 ,85")).toEqual([38, 57, 97, 85]);
  });
  it("빈 값과 잘못된 칸은 건너뛴다", () => {
    expect(parseTermCounts("")).toEqual([]);
    expect(parseTermCounts("38, , abc, 57")).toEqual([38, 57]);
  });
});

describe("SettingsInputSchema 홈 지표", () => {
  const base = SettingsInputSchema.shape;
  it("기수별 인원 형식을 검사한다", () => {
    expect(base.term_member_counts.safeParse("38, 57, 97").success).toBe(true);
    expect(base.term_member_counts.safeParse("").success).toBe(true);
    expect(base.term_member_counts.safeParse("38; 57").success).toBe(false);
  });
  it("빈 연도 · 기수는 0으로 저장한다", () => {
    expect(base.founded_year.parse("")).toBe(0);
    expect(base.current_term.parse("12")).toBe(12);
    expect(base.founded_year.safeParse("21").success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { ReviewInputSchema, ReviewRowSchema, reviewCaption } from "./review";

const body = "열 글자가 넘는 후기예요.";

describe("ReviewInputSchema (활동 후기, BL-78)", () => {
  it("봉사 · 버킷 · 가린 이름 · 본문 길이를 검사하고, 활동 이름 · 기수는 선택", () => {
    expect(ReviewInputSchema.safeParse({ kind: "봉사", activity: "연탄 나눔", name: "민**", term: "12", body }).success).toBe(true);
    const noTerm = ReviewInputSchema.safeParse({ kind: "버킷", name: "민**", term: "", body });
    expect(noTerm.success && noTerm.data.term).toBe(0);
    expect(noTerm.success && noTerm.data.activity).toBe("");
    expect(ReviewInputSchema.safeParse({ kind: "봉사", name: "민수진님123", term: "12", body }).success).toBe(false);
    expect(ReviewInputSchema.safeParse({ kind: "봉사부", name: "민**", term: "12", body }).success).toBe(false);
    expect(ReviewInputSchema.safeParse({ kind: "봉사", activity: "가".repeat(41), name: "민**", body }).success).toBe(false);
  });
});

describe("ReviewRowSchema", () => {
  const base = { id: "R-20261101-a001", created_at: "2026-11-01 10:00", name: "민**", body, hidden: "" };
  it("예전 부서 후기 행(kind 없음)도 읽는다", () => {
    const r = ReviewRowSchema.safeParse({ ...base, dept: "봉사부", term: "12" });
    expect(r.success && r.data.kind).toBe(undefined);
    expect(r.success && r.data.dept).toBe("봉사부");
  });
  it("활동 후기 행: 기수 빈칸은 0", () => {
    const r = ReviewRowSchema.safeParse({ ...base, kind: "버킷", activity: "MT", dept: "", term: "" });
    expect(r.success && r.data.kind).toBe("버킷");
    expect(r.success && r.data.term).toBe(0);
  });
});

describe("reviewCaption", () => {
  it("활동 이름 · 기수, 없으면 종류", () => {
    expect(reviewCaption({ kind: "봉사", activity: "연탄 나눔", term: 12 })).toBe("연탄 나눔 · 12기");
    expect(reviewCaption({ kind: "버킷", activity: "", term: 0 })).toBe("버킷 활동");
  });
});

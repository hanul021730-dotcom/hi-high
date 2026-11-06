import { describe, expect, it } from "vitest";
import { ReviewInputSchema } from "./review";

describe("ReviewInputSchema", () => {
  it("가린 이름 · 기수 · 본문 길이를 검사한다", () => {
    expect(ReviewInputSchema.safeParse({ dept: "봉사부", name: "민**", term: "12", body: "열 글자가 넘는 후기예요." }).success).toBe(true);
    expect(ReviewInputSchema.safeParse({ dept: "봉사부", name: "민수진님123", term: "12", body: "열 글자가 넘는 후기예요." }).success).toBe(false);
    expect(ReviewInputSchema.safeParse({ dept: "기타", name: "민**", term: "12", body: "열 글자가 넘는 후기예요." }).success).toBe(false);
  });
});

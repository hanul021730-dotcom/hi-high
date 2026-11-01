import { describe, expect, it } from "vitest";
import { RecruitAlertInputSchema } from "./recruit";

describe("RecruitAlertInputSchema", () => {
  it("앞뒤 공백을 지우고 소문자로 맞춘다", () => {
    expect(RecruitAlertInputSchema.parse({ email: "  Hanul@Example.com " })).toEqual({ email: "hanul@example.com" });
  });

  it("이메일 형식이 아니면 거절한다", () => {
    expect(RecruitAlertInputSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
    expect(RecruitAlertInputSchema.safeParse({ email: "" }).success).toBe(false);
    expect(RecruitAlertInputSchema.safeParse({}).success).toBe(false);
  });

  it("120자를 넘으면 거절한다", () => {
    expect(RecruitAlertInputSchema.safeParse({ email: `${"a".repeat(115)}@x.com` }).success).toBe(false);
  });
});

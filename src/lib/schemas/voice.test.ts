import { describe, expect, it } from "vitest";
import { hasContact, isLongVoiceBody, VoiceInputSchema } from "./voice";

const base = { kind: "칭찬", scope: "public" } as const;

describe("VoiceInputSchema", () => {
  it("10~500자만 받는다", () => {
    expect(VoiceInputSchema.safeParse({ ...base, body: "아홉자아홉자아홉자" }).success).toBe(false);
    expect(VoiceInputSchema.safeParse({ ...base, body: "열자열자열자열자열자" }).success).toBe(true);
    expect(VoiceInputSchema.safeParse({ ...base, body: "가".repeat(500) }).success).toBe(true);
    expect(VoiceInputSchema.safeParse({ ...base, body: "가".repeat(501) }).success).toBe(false);
  });

  it("전화번호 · 이메일이 있으면 거절한다", () => {
    const phone = VoiceInputSchema.safeParse({ ...base, body: "연락 주세요 010-1234-5678 입니다" });
    expect(phone.success).toBe(false);
    if (!phone.success) expect(phone.error.issues[0]?.message).toBe("연락처는 적지 말아 주세요");
    expect(VoiceInputSchema.safeParse({ ...base, body: "메일은 someone@example.com 으로요" }).success).toBe(false);
    expect(hasContact("그냥 평범한 한마디입니다")).toBe(false);
  });

  it("종류 · 범위는 정해진 값만", () => {
    expect(VoiceInputSchema.safeParse({ kind: "잡담", scope: "public", body: "열자열자열자열자열자" }).success).toBe(false);
    expect(VoiceInputSchema.safeParse({ kind: "건의", scope: "all", body: "열자열자열자열자열자" }).success).toBe(false);
  });
});

describe("isLongVoiceBody", () => {
  it("짧은 글은 접지 않는다", () => {
    expect(isLongVoiceBody("지난주 플로깅 재밌었어요")).toBe(false);
  });
  it("190자 넘거나 8줄 넘으면 접는다", () => {
    expect(isLongVoiceBody("가".repeat(191))).toBe(true);
    expect(isLongVoiceBody(Array(9).fill("줄").join("\n"))).toBe(true);
  });
});

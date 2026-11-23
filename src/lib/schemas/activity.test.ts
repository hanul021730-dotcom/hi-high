import { describe, expect, it } from "vitest";
import { ActivityRowSchema, normalizeInstagramUrl, SetInstagramUrlInputSchema } from "./activity";

const row = {
  id: "A-20261024-1a2b",
  created_at: "2026-10-25 21:00",
  updated_at: "",
  source: "form",
  form_response_id: "",
  dept: "홍보부",
  type: "카드뉴스",
  title: "10월 카드뉴스",
  date: "2026-10-24",
  participants: "3",
  author: "김OO",
  body: "",
  folder_id: "1AbCdEfGhIjKlMnOpQrStUvWxYz",
  folder_url: "",
  cover_file_name: "",
  published: "TRUE",
  deleted: "FALSE",
  note: "",
};

describe("normalizeInstagramUrl", () => {
  it("게시물 · 릴스 주소는 추적 파라미터를 떼고 정규화한다", () => {
    expect(normalizeInstagramUrl("https://www.instagram.com/p/DfEBHUCAbPd/?utm_source=ig_web_copy_link&exln=abc")).toBe("https://www.instagram.com/p/DfEBHUCAbPd/");
    expect(normalizeInstagramUrl("https://instagram.com/reel/Abc_12-xyz")).toBe("https://www.instagram.com/reel/Abc_12-xyz/");
  });
  it("인스타그램 게시물이 아니면 빈 문자열", () => {
    expect(normalizeInstagramUrl("")).toBe("");
    expect(normalizeInstagramUrl("https://www.instagram.com/hihigh__official/")).toBe("");
    expect(normalizeInstagramUrl("http://www.instagram.com/p/abc/")).toBe("");
    expect(normalizeInstagramUrl("javascript:alert(1)")).toBe("");
  });
});

describe("ActivityRowSchema.type (BL-81)", () => {
  it("예전 유형(카드뉴스 · 기획 · 기타)은 행을 버리지 않고 '행사'로 읽는다", () => {
    for (const type of ["카드뉴스", "기획", "기타", ""]) expect(ActivityRowSchema.parse({ ...row, type }).type).toBe("행사");
  });
  it("봉사 · 버킷 · 행사는 그대로", () => {
    for (const type of ["봉사", "버킷", "행사"]) expect(ActivityRowSchema.parse({ ...row, type }).type).toBe(type);
  });
});

describe("ActivityRowSchema.instagram_url", () => {
  it("열이 없거나 비어 있으면 빈 문자열", () => {
    expect(ActivityRowSchema.parse(row).instagram_url).toBe("");
    expect(ActivityRowSchema.parse({ ...row, instagram_url: "  " }).instagram_url).toBe("");
  });
  it("잘못된 링크는 행을 버리지 않고 빈 문자열로 둔다", () => {
    expect(ActivityRowSchema.parse({ ...row, instagram_url: "https://example.com/x" }).instagram_url).toBe("");
  });
  it("정상 링크는 정규화해서 보관한다", () => {
    expect(ActivityRowSchema.parse({ ...row, instagram_url: "https://www.instagram.com/p/DfEBHUCAbPd/?x=1" }).instagram_url).toBe("https://www.instagram.com/p/DfEBHUCAbPd/");
  });
});

describe("SetInstagramUrlInputSchema", () => {
  it("빈 값은 링크 지우기로 허용, 다른 사이트 링크는 거부", () => {
    expect(SetInstagramUrlInputSchema.safeParse({ id: "A-20261024-1a2b", instagramUrl: "" }).success).toBe(true);
    expect(SetInstagramUrlInputSchema.safeParse({ id: "A-20261024-1a2b", instagramUrl: "https://example.com" }).success).toBe(false);
    expect(SetInstagramUrlInputSchema.safeParse({ id: "bad", instagramUrl: "" }).success).toBe(false);
  });
});

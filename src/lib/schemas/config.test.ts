import { describe, expect, it } from "vitest";
import { parseTermCounts, SettingsInputSchema, SiteConfigSchema } from "./config";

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

describe("cafe_url (BL-44 푸터 CONTACT)", () => {
  it("키가 없으면 기본 카페 주소", () => {
    expect(SiteConfigSchema.parse({}).cafe_url).toBe("https://cafe.naver.com/skybluej7n94");
  });
  it("일부러 비우거나 https가 아니면 빈 값(→ 이메일 표시)", () => {
    expect(SiteConfigSchema.parse({ cafe_url: "" }).cafe_url).toBe("");
    expect(SiteConfigSchema.parse({ cafe_url: "javascript:alert(1)" }).cafe_url).toBe("");
  });
  it("설정 저장은 https 주소만 받는다", () => {
    const f = SettingsInputSchema.shape.cafe_url;
    expect(f.safeParse("https://cafe.naver.com/x").success).toBe(true);
    expect(f.safeParse("").success).toBe(true);
    expect(f.safeParse("http://cafe.naver.com/x").success).toBe(false);
  });
});

describe("recruit intro settings", () => {
  it("keeps line breaks and blank lines inside the title and body", () => {
    const title = SettingsInputSchema.shape.recruit_title.parse("  이번 겨울,\n같이 뭐 해요?  ");
    const body = SettingsInputSchema.shape.recruit_text.parse("첫 문단\n둘째 줄\n\n새 문단");
    expect(title).toBe("이번 겨울,\n같이 뭐 해요?");
    expect(body).toBe("첫 문단\n둘째 줄\n\n새 문단");
  });
  it("uses the example only when the sheet has no key yet; a saved empty value stays empty", () => {
    expect(SiteConfigSchema.parse({}).recruit_title).toBe("이번 주말,\n하이하이랑 뭐 해요?");
    expect(SiteConfigSchema.parse({ recruit_title: "", recruit_text: "" })).toMatchObject({ recruit_title: "", recruit_text: "" });
  });
});

describe("kakao_channel_url", () => {
  const parse = (v: string) => SettingsInputSchema.shape.kakao_channel_url.safeParse(v);
  it("accepts the http link from the channel admin and saves it as https", () => {
    expect(parse(" http://pf.kakao.com/_vbxhNX ")).toEqual({ success: true, data: "https://pf.kakao.com/_vbxhNX" });
    expect(parse("https://pf.kakao.com/_vbxhNX/friend").success).toBe(true);
    expect(parse("").success).toBe(true);
  });
  it("rejects other sites", () => {
    expect(parse("https://example.com/_vbxhNX").success).toBe(false);
  });
});

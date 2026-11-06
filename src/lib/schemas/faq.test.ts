import { describe, expect, it } from "vitest";
import { seedFaq } from "../seed";
import { FaqRowSchema, groupFaq, linkifyParagraph, parseAnswer, type FaqItem } from "./faq";

const row = { id: "F-001", question: "누가 지원할 수 있나요?", answer: "[지원서 확인 후 채움]", order: "1", published: "TRUE" };

describe("FaqRowSchema", () => {
  it("정상 행", () => {
    const r = FaqRowSchema.parse(row);
    expect(r.order).toBe(1);
    expect(r.published).toBe(true);
  });
  it("질문 · 답변이 비면 거절", () => {
    expect(FaqRowSchema.safeParse({ ...row, question: " " }).success).toBe(false);
    expect(FaqRowSchema.safeParse({ ...row, answer: "" }).success).toBe(false);
  });
  it("published가 비면 FALSE", () => {
    expect(FaqRowSchema.parse({ ...row, published: "" }).published).toBe(false);
  });
});

describe("parseAnswer", () => {
  it("빈 줄로 문단을 나눈다", () => {
    expect(parseAnswer("첫 문단\n\n둘째 문단\r\n\r\n셋째")).toHaveLength(3);
  });
  it("https 주소와 사이트 경로만 링크로", () => {
    const [segs] = parseAnswer("자세한 건 /privacy 와 https://example.com/a?b=1, http://bad.com 참고");
    const links = segs!.filter((s) => s.kind === "link");
    expect(links).toEqual([
      { kind: "link", text: "/privacy", href: "/privacy", external: false },
      { kind: "link", text: "https://example.com/a?b=1", href: "https://example.com/a?b=1", external: true },
    ]);
  });
  it("문장 끝 마침표는 링크에 넣지 않는다", () => {
    const segs = linkifyParagraph("회비는 /finance.");
    expect(segs).toEqual([
      { kind: "text", text: "회비는 " },
      { kind: "link", text: "/finance", href: "/finance", external: false },
      { kind: "text", text: "." },
    ]);
  });
  it("HTML · 모르는 경로 · 파일 경로는 글자로 둔다", () => {
    expect(linkifyParagraph("<a href=x>/admin</a> src/apply/page")).toEqual([{ kind: "text", text: "<a href=x>/admin</a> src/apply/page" }]);
  });
});

describe("category (BL-45)", () => {
  it("열이 없거나 모르는 값이면 기타", () => {
    expect(FaqRowSchema.parse(row).category).toBe("기타");
    expect(FaqRowSchema.parse({ ...row, category: "???" }).category).toBe("기타");
    expect(FaqRowSchema.parse({ ...row, category: " 부서 " }).category).toBe("부서");
  });
  const item = (id: string, category: FaqItem["category"], order: number): FaqItem => ({ id, category, question: "q", answer: "a", order });
  it("지원 · 활동 · 부서 · 기타 순서로 묶고 빈 카테고리는 뺀다", () => {
    const g = groupFaq([item("3", "기타", 1), item("1", "활동", 2), item("2", "활동", 1)]);
    expect(g.map((x) => x.category)).toEqual(["활동", "기타"]);
    expect(g[0]?.items.map((i) => i.id)).toEqual(["2", "1"]);
  });
});

describe("seedFaq (BL-45 20문항)", () => {
  it("지원 1 · 활동 9 · 부서 4 · 기타 6, 날짜 없음, 길이 제한 안", () => {
    expect(groupFaq(seedFaq).map((g) => [g.category, g.items.length])).toEqual([["지원", 1], ["활동", 9], ["부서", 4], ["기타", 6]]);
    expect(seedFaq.every((i) => !/\d\/\d|월 \d+일/.test(i.question + i.answer))).toBe(true);
    expect(seedFaq.every((i) => i.question.length <= 120 && i.answer.length <= 2000)).toBe(true);
    expect(new Set(seedFaq.map((i) => i.id)).size).toBe(seedFaq.length);
  });
});

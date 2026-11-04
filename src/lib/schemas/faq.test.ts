import { describe, expect, it } from "vitest";
import { FaqRowSchema, linkifyParagraph, parseAnswer } from "./faq";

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

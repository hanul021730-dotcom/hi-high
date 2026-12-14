import { describe, expect, it } from "vitest";
import { bodyParagraphs, titleLines } from "./recruit-intro";

describe("recruit intro text", () => {
  it("keeps title line breaks and drops empty lines and emoji", () => {
    expect(titleLines("이번 주말,\r\n\n하이하이랑 뭐 해요? 🌱")).toEqual(["이번 주말,", "하이하이랑 뭐 해요?"]);
    expect(titleLines("  ")).toEqual([]);
  });
  it("glues parentheses to the neighbouring word so lines only break at spaces", () => {
    const WJ = "⁠";
    expect(titleLines("새로운 만남(Hi)으로, 더 높이(High)")).toEqual([`새로운 만남${WJ}(Hi)${WJ}으로, 더 높이${WJ}(High)`]);
    expect(titleLines("하이하이 (HI-HIGH) 14기")).toEqual(["하이하이 (HI-HIGH) 14기"]);
    expect(bodyParagraphs("봉사(정기)와 버킷")).toEqual([[`봉사${WJ}(정기)${WJ}와 버킷`]]);
  });
  it("splits body into paragraphs on blank lines, lines on single breaks", () => {
    expect(bodyParagraphs("첫 줄\n둘째 줄\n\n\n새 문단\n")).toEqual([["첫 줄", "둘째 줄"], ["새 문단"]]);
    expect(bodyParagraphs("")).toEqual([]);
  });
});

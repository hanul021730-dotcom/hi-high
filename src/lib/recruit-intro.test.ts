import { describe, expect, it } from "vitest";
import { bodyParagraphs, titleLines } from "./recruit-intro";

describe("recruit intro text", () => {
  it("keeps title line breaks and drops empty lines and emoji", () => {
    expect(titleLines("이번 주말,\r\n\n하이하이랑 뭐 해요? 🌱")).toEqual(["이번 주말,", "하이하이랑 뭐 해요?"]);
    expect(titleLines("  ")).toEqual([]);
  });
  it("splits body into paragraphs on blank lines, lines on single breaks", () => {
    expect(bodyParagraphs("첫 줄\n둘째 줄\n\n\n새 문단\n")).toEqual([["첫 줄", "둘째 줄"], ["새 문단"]]);
    expect(bodyParagraphs("")).toEqual([]);
  });
});

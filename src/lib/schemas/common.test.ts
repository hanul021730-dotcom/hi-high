import { describe, expect, it } from "vitest";
import { sheetDate } from "./common";

describe("sheetDate", () => {
  it("YYYY-MM-DD는 그대로", () => {
    expect(sheetDate.parse("2026-10-28")).toBe("2026-10-28");
  });
  it("시트가 날짜로 바꿔 내려주는 형식도 YYYY-MM-DD로 맞춘다", () => {
    expect(sheetDate.parse("2026. 10. 28")).toBe("2026-10-28");
    expect(sheetDate.parse("2026. 1. 5.")).toBe("2026-01-05");
    expect(sheetDate.parse("2026/10/28")).toBe("2026-10-28");
    expect(sheetDate.parse(" 2026-1-5 ")).toBe("2026-01-05");
    expect(sheetDate.parse("'2026-09-11")).toBe("2026-09-11");
  });
  it("날짜가 아니면 거부", () => {
    expect(sheetDate.safeParse("10/28/2026").success).toBe(false);
    expect(sheetDate.safeParse("2026-13-01").success).toBe(false);
    expect(sheetDate.safeParse("").success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { isSafeImageType, SAFE_IMAGE_HEADERS } from "./image-safety";

describe("isSafeImageType (SEC-02)", () => {
  it("사진 형식은 통과", () => {
    for (const t of ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "IMAGE/JPEG", "image/png; charset=binary"]) {
      expect(isSafeImageType(t)).toBe(true);
    }
  });

  it("SVG는 그림 형식이어도 막는다(스크립트를 담을 수 있다)", () => {
    expect(isSafeImageType("image/svg+xml")).toBe(false);
    expect(isSafeImageType("image/svg+xml; charset=utf-8")).toBe(false);
  });

  it("그림이 아닌 것 · 빈 값은 막는다", () => {
    for (const t of ["text/html", "application/pdf", "application/octet-stream", "", null, undefined]) {
      expect(isSafeImageType(t)).toBe(false);
    }
  });

  it("응답 머리말: 형식 추측 금지 + 직접 열려도 실행 금지", () => {
    expect(SAFE_IMAGE_HEADERS["X-Content-Type-Options"]).toBe("nosniff");
    expect(SAFE_IMAGE_HEADERS["Content-Security-Policy"]).toContain("sandbox");
  });
});

// FN-A16 임원진 관리: 입력 검증 · 새 id · 사진 링크
import { describe, expect, it } from "vitest";
import { driveFileId, nextStaffId, StaffSaveInputSchema } from "./others";

describe("nextStaffId", () => {
  it("그 기수 순번 다음 번호", () => {
    expect(nextStaffId(12, ["S-012-01", "S-012-04", "S-011-09"])).toBe("S-012-05");
    expect(nextStaffId(13, ["S-012-01"])).toBe("S-013-01");
  });
});

describe("driveFileId", () => {
  it("드라이브 공유 링크에서 파일 id만", () => {
    expect(driveFileId("https://drive.google.com/file/d/1AbCdEfGhIjKlMn/view?usp=sharing")).toBe("1AbCdEfGhIjKlMn");
    expect(driveFileId("https://drive.google.com/open?id=1AbCdEfGhIjKlMn")).toBe("1AbCdEfGhIjKlMn");
    expect(driveFileId(" 1AbCdEfGhIjKlMn ")).toBe("1AbCdEfGhIjKlMn");
    expect(driveFileId("")).toBe("");
  });
});

describe("StaffSaveInputSchema", () => {
  const base = { term: "12", name: "김하이", role: "회장", dept: "공통", photo: "", intro: "", order: "", active: "on" };
  it("폼 값을 바꿔 읽는다", () => {
    const r = StaffSaveInputSchema.parse(base);
    expect(r).toMatchObject({ term: 12, active: true, order: undefined, photo: "" });
  });
  it("필수 · 길이 · 부서 확인", () => {
    expect(StaffSaveInputSchema.safeParse({ ...base, name: "" }).success).toBe(false);
    expect(StaffSaveInputSchema.safeParse({ ...base, role: "가".repeat(21) }).success).toBe(false);
    expect(StaffSaveInputSchema.safeParse({ ...base, dept: "운영부" }).success).toBe(false);
    expect(StaffSaveInputSchema.safeParse({ ...base, intro: "가".repeat(61) }).success).toBe(false);
    expect(StaffSaveInputSchema.safeParse({ ...base, photo: "https://example.com/a b" }).success).toBe(false);
  });
});

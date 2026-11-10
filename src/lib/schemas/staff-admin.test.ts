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

describe("StaffBulkInputSchema (BL-57 한 번에 추가)", async () => {
  const { StaffBulkInputSchema, STAFF_SLOTS } = await import("./others");
  const row = (o: Record<string, unknown>) => ({ role: "회장", dept: "공통", name: "", intro: "", photo: "", order: 1, ...o });
  it("빈 줄은 통과하고, 이름만 있어도 저장 대상", () => {
    const r = StaffBulkInputSchema.safeParse({ term: "12", rows: [row({ name: "김하이" }), row({ role: "부회장", order: 2 })] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.term).toBe(12);
  });
  it("직접 쓰는 줄에 이름은 있는데 직책이 없으면 거절", () => {
    const r = StaffBulkInputSchema.safeParse({ term: 12, rows: [row({ role: "", name: "박하이" })] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toContain("직책");
  });
  it("사진 칸에 드라이브 공유 링크를 넣으면 파일 id만 남는다", () => {
    const r = StaffBulkInputSchema.safeParse({ term: 12, rows: [row({ name: "김하이", photo: "https://drive.google.com/file/d/1AbCdEfGhIjKlMn/view" })] });
    expect(r.success && r.data.rows[0]?.photo).toBe("1AbCdEfGhIjKlMn");
  });
  it("조직도 9자리", () => {
    expect(STAFF_SLOTS.map((s) => s.role)).toEqual(["회장", "부회장", "총무", "봉사부장", "봉사차장", "문화부장", "문화차장", "홍보부장", "홍보차장"]);
  });
});

import { describe, expect, it } from "vitest";
import { matchStaffBulkRows } from "./staff-bulk";

const existing = [
  { id: "S-010-01", term: 10, role: "봉사부장", name: "변지민" },
  { id: "S-009-01", term: 9, role: "봉사부장", name: "변지민" },
];

describe("matchStaffBulkRows", () => {
  it("reuses the existing person when the same term · role · name is sent again without id", () => {
    const out = matchStaffBulkRows(10, [{ role: "봉사부장", name: "변지민" }], existing);
    expect(out.map((o) => o.id)).toEqual(["S-010-01"]);
  });
  it("adds when only another term has that person", () => {
    const out = matchStaffBulkRows(11, [{ role: "봉사부장", name: "변지민" }], existing);
    expect(out.map((o) => o.id)).toEqual([null]);
  });
  it("ignores spacing differences and keeps an explicit id", () => {
    expect(matchStaffBulkRows(10, [{ role: "봉사 부장", name: " 변지민" }], existing)[0]?.id).toBe("S-010-01");
    expect(matchStaffBulkRows(10, [{ id: "S-010-07", role: "봉사부장", name: "변지민" }], existing)[0]?.id).toBe("S-010-07");
  });
  it("keeps only the first of repeated rows in one submission and skips empty names", () => {
    const rows = [
      { role: "문화부장", name: "우정원" },
      { role: "문화부장", name: "우정원" },
      { role: "문화차장", name: "" },
    ];
    expect(matchStaffBulkRows(10, rows, existing)).toEqual([{ row: rows[0], id: null }]);
  });
});

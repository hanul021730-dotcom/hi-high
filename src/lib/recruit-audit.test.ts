// TC-38 접수 점검: 저장소 파일 · 접수 행 · 드라이브 사본 맞춰 보기 (FN-A11a)
import { describe, expect, it } from "vitest";
import { auditApplicants, isAuditClean, isDriveLink, PENDING_WINDOW_MS } from "./recruit-audit";

const folder = "prod/13기/";
const now = 1_800_000_000_000;
const old = now - PENDING_WINDOW_MS - 1;
const file = (name: string, modifiedAt = old) => ({ key: `${folder}${name}`, size: 4_194_304, modifiedAt });
const row = (id: string, name: string, driveUrl = "https://drive.google.com/file/d/abc/view") => ({ id, name: `지원자${id}`, fileId: `${folder}${name}`, driveUrl });

describe("auditApplicants", () => {
  it("세 곳이 다 맞으면 문제 없음", () => {
    const audit = auditApplicants({ folder, files: [file("a.pdf"), file("b.pdf")], rows: [row("1", "a.pdf"), row("2", "b.pdf")], now });
    expect(audit).toMatchObject({ files: 2, rows: 2, copies: 2, pending: 0, unrecorded: [], lost: [], uncopied: [] });
    expect(isAuditClean(audit)).toBe(true);
  });

  it("드라이브 사본이 빠진 접수를 다시 복사 대상으로 찾는다", () => {
    const audit = auditApplicants({ folder, files: [file("a.pdf"), file("b.pdf")], rows: [row("1", "a.pdf"), row("2", "b.pdf", "")], now });
    expect(audit.copies).toBe(1);
    expect(audit.uncopied).toEqual([{ id: "2", name: "지원자2" }]);
    expect(isAuditClean(audit)).toBe(false);
  });

  it("파일은 있는데 접수 기록이 없으면 알려 준다 — 방금 올라온 파일은 접수 중으로 센다", () => {
    const audit = auditApplicants({ folder, files: [file("a.pdf"), file("orphan.pdf"), file("fresh.pdf", now - 60_000)], rows: [row("1", "a.pdf")], now });
    expect(audit.unrecorded.map((f) => f.fileName)).toEqual(["orphan.pdf"]);
    expect(audit.pending).toBe(1);
    expect(isAuditClean(audit)).toBe(false);
  });

  it("접수 기록은 있는데 파일이 없으면 알려 주고, 복사 대상에서는 뺀다", () => {
    const audit = auditApplicants({ folder, files: [], rows: [row("1", "gone.pdf", "")], now });
    expect(audit.lost).toEqual([{ id: "1", name: "지원자1" }]);
    expect(audit.uncopied).toEqual([]);
  });

  it("다른 폴더에 저장된 옛 접수는 파일 없음으로 보지 않는다", () => {
    const audit = auditApplicants({ folder, files: [], rows: [{ id: "1", name: "옛 접수", fileId: "legacy/13_a.pdf", driveUrl: "" }], now });
    expect(audit.lost).toEqual([]);
    expect(audit.uncopied).toEqual([{ id: "1", name: "옛 접수" }]);
  });

  it("폴더 자리표시 키는 파일로 세지 않는다", () => {
    const audit = auditApplicants({ folder, files: [{ key: folder, size: 0, modifiedAt: old }, file("a.pdf")], rows: [row("1", "a.pdf")], now });
    expect(audit.files).toBe(1);
    expect(audit.unrecorded).toEqual([]);
  });
});

describe("isDriveLink", () => {
  it("드라이브 주소만 사본으로 본다", () => {
    expect(isDriveLink("https://drive.google.com/file/d/x/view")).toBe(true);
    expect(isDriveLink("https://docs.google.com/document/d/x")).toBe(true);
    expect(isDriveLink("")).toBe(false);
    expect(isDriveLink("https://evil.example/drive.google.com/")).toBe(false);
  });
});

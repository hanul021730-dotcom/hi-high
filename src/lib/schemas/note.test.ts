import { describe, expect, it } from "vitest";
import { groupNotes, nextNoteId, NoteRowSchema, NoteSaveInputSchema } from "./note";

describe("NoteRowSchema", () => {
  const row = { id: "N-001", category: "OT", title: "유의점", body: "첫 줄\n\n둘째 줄", updated_at: "2026-11-06 15:30", author: "", archived: "FALSE" };
  it("정상 행을 읽는다", () => {
    const r = NoteRowSchema.parse(row);
    expect(r.archived).toBe(false);
    expect(r.body).toBe("첫 줄\n\n둘째 줄");
  });
  it("id 형식이나 제목이 잘못되면 거절한다", () => {
    expect(NoteRowSchema.safeParse({ ...row, id: "X-1" }).success).toBe(false);
    expect(NoteRowSchema.safeParse({ ...row, title: " " }).success).toBe(false);
  });
});

describe("NoteSaveInputSchema", () => {
  it("폴더와 제목은 필수, 본문은 비어도 된다", () => {
    expect(NoteSaveInputSchema.safeParse({ category: "OT", title: "t", body: "" }).success).toBe(true);
    expect(NoteSaveInputSchema.safeParse({ category: "", title: "t", body: "" }).success).toBe(false);
    expect(NoteSaveInputSchema.safeParse({ category: "OT", title: "", body: "" }).success).toBe(false);
  });
  it("본문은 3000자까지", () => {
    expect(NoteSaveInputSchema.safeParse({ category: "OT", title: "t", body: "가".repeat(3001) }).success).toBe(false);
  });
});

describe("nextNoteId · groupNotes", () => {
  it("최대 순번 + 1", () => {
    expect(nextNoteId([])).toBe("N-001");
    expect(nextNoteId(["N-001", "N-007", "bad"])).toBe("N-008");
  });
  it("폴더별로 묶고 보관은 따로, 최근 수정 순", () => {
    const n = (id: string, category: string, updatedAt: string, archived = false) => ({ id, category, title: id, body: "", updatedAt, archived });
    const g = groupNotes([n("N-001", "OT", "2026-11-01"), n("N-002", "OT", "2026-11-05"), n("N-003", "회식", "2026-11-02", true)]);
    expect(g.byFolder.get("OT")?.map((x) => x.id)).toEqual(["N-002", "N-001"]);
    expect(g.archived.map((x) => x.id)).toEqual(["N-003"]);
  });
});

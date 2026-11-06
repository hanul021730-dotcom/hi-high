import "server-only";
// Notes 탭 → 자료함 폴더별 메모 (FN-A08b). 운영진 전용, 캐시 없음. 지우지 않고 archived로 내린다.
// 탭이 없으면 처음 저장할 때 만든다. 쓰기 직전에 id로 행을 다시 찾는다.
import { isSheetsConfigured } from "@/lib/env";
import { nowKST } from "@/lib/format";
import { addTab, appendRow, hasTab, readTabs, updateCells } from "@/lib/google/sheets";
import { nextNoteId, NOTE_COLUMNS, NOTE_TAB, NoteRowSchema, type NoteItem, type NoteSaveInput } from "@/lib/schemas/note";

type WriteResult = { ok: true; data: { id: string } } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string };

async function readSheet() {
  const tab = (await readTabs([NOTE_TAB]))[NOTE_TAB] ?? { header: [], rows: [] };
  const rowById = new Map<string, number>();
  for (const row of tab.rows) {
    const id = (row.cells["id"] ?? "").trim();
    if (id && !rowById.has(id)) rowById.set(id, row.rowNumber);
  }
  return { header: tab.header, rowById };
}

/** 메모 전체(보관 포함). 시트가 없거나 Notes 탭이 아직 없으면 빈 목록. */
export async function getNotes(): Promise<NoteItem[]> {
  if (!isSheetsConfigured() || !(await hasTab(NOTE_TAB))) return [];
  const tab = (await readTabs([NOTE_TAB]))[NOTE_TAB];
  const items: NoteItem[] = [];
  for (const row of tab?.rows ?? []) {
    // archived 열을 체크박스로 만들면 빈 줄에도 FALSE가 들어 있다 — id와 제목이 없으면 빈 줄로 보고 건너뛴다
    if ((row.cells["id"] ?? "").trim() === "" && (row.cells["title"] ?? "").trim() === "") continue;
    const parsed = NoteRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:notes] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    items.push({ id: r.id, category: r.category, title: r.title, body: r.body, updatedAt: r.updated_at, archived: r.archived });
  }
  return items;
}

/** 메모 저장: input.id가 있으면 수정, 없으면 추가. author = 작성한 사람 표시(운영진 공용이라 빈 값 허용). */
export async function saveNote(input: NoteSaveInput): Promise<WriteResult> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 저장할 수 없어요." };
  if (!(await hasTab(NOTE_TAB))) await addTab(NOTE_TAB, NOTE_COLUMNS);
  const sheet = await readSheet();
  const missing = NOTE_COLUMNS.filter((c) => !sheet.header.includes(c));
  if (missing.length) return { ok: false, code: "UPSTREAM", message: `Notes 탭에 열이 없어요: ${missing.join(", ")}` };
  const now = nowKST();
  if (input.id) {
    const rowNumber = sheet.rowById.get(input.id);
    if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
    const cells: [string, string][] = [
      ["category", input.category],
      ["title", input.title],
      ["body", input.body],
      ["updated_at", now],
    ];
    await updateCells({ [NOTE_TAB]: sheet.header }, cells.map(([column, value]) => ({ tab: NOTE_TAB, rowNumber, column, value })));
    return { ok: true, data: { id: input.id } };
  }
  const id = nextNoteId([...sheet.rowById.keys()]);
  await appendRow(NOTE_TAB, sheet.header, { id, category: input.category, title: input.title, body: input.body, updated_at: now, author: "", archived: "FALSE" });
  return { ok: true, data: { id } };
}

/** 보관(archived) 전환 · 되살리기. 행은 지우지 않는다. */
export async function setNoteArchived(id: string, archived: boolean): Promise<WriteResult> {
  if (!isSheetsConfigured() || !(await hasTab(NOTE_TAB))) return { ok: false, code: "UPSTREAM", message: "Notes 탭이 없어 바꿀 수 없어요." };
  const sheet = await readSheet();
  const rowNumber = sheet.rowById.get(id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  await updateCells({ [NOTE_TAB]: sheet.header }, [{ tab: NOTE_TAB, rowNumber, column: "archived", value: archived ? "TRUE" : "FALSE" }]);
  return { ok: true, data: { id } };
}

// Notes 탭 — 자료함 폴더별 메모 (FN-A08b, 데이터정의서 2.6a). 운영진 전용.
import { z } from "zod";
import { sheetBool, sheetText, TEMPLATE_FOLDER_MAX } from "./common";

export const NOTE_TAB = "Notes";
export const NOTE_COLUMNS = ["id", "category", "title", "body", "updated_at", "author", "archived"];
const NOTE_ID_RE = /^N-\d{3,5}$/;

export const NoteRowSchema = z.object({
  id: z.string().trim().regex(NOTE_ID_RE),
  category: sheetText.pipe(z.string().min(1).max(TEMPLATE_FOLDER_MAX)),
  title: z.string().trim().min(1).max(80),
  body: z.string().default(""), // 줄바꿈 유지를 위해 trim만 하지 않고 그대로
  updated_at: sheetText,
  author: sheetText,
  archived: sheetBool,
});

export type NoteItem = { id: string; category: string; title: string; body: string; updatedAt: string; archived: boolean };

export const NoteSaveInputSchema = z.object({
  id: z.string().regex(NOTE_ID_RE).optional(),
  category: z.string().trim().min(1, "폴더를 고르거나 새 폴더 이름을 적어 주세요").max(TEMPLATE_FOLDER_MAX, `폴더 이름은 ${TEMPLATE_FOLDER_MAX}자까지`),
  title: z.string().trim().min(1, "제목을 적어 주세요").max(80, "제목은 80자까지"),
  body: z.string().trim().max(3000, "메모는 3000자까지"),
});
export type NoteSaveInput = z.infer<typeof NoteSaveInputSchema>;

export const SetNoteArchivedInputSchema = z.object({ id: z.string().regex(NOTE_ID_RE), archived: z.boolean() });

/** 새 메모 id: N-{3자리 순번}(기존 최대 + 1). */
export function nextNoteId(ids: readonly string[]): string {
  let max = 0;
  for (const id of ids) {
    const m = /^N-(\d{1,5})$/.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `N-${String(max + 1).padStart(3, "0")}`;
}

/** 폴더(category)별로 묶는다. 보관한 메모는 제외하고 최근 수정 순. */
export function groupNotes(all: readonly NoteItem[]): { byFolder: Map<string, NoteItem[]>; archived: NoteItem[] } {
  const byFolder = new Map<string, NoteItem[]>();
  const archived: NoteItem[] = [];
  for (const n of [...all].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) {
    if (n.archived) {
      archived.push(n);
      continue;
    }
    byFolder.set(n.category, [...(byFolder.get(n.category) ?? []), n]);
  }
  return { byFolder, archived };
}

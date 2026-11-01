import "server-only";
// Templates 탭 → 자료함 (FN-A08). 운영진 전용, 캐시 없음. 추가 · 수정 · 보관은 헤더 이름으로 열을 찾아 쓴다.
import { randomBytes } from "node:crypto";
import { isSheetsConfigured } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { appendRow, readTabs, updateCells } from "@/lib/google/sheets";
import { guessTemplateKind, TemplateRowSchema, type TemplateInput, type TemplateItem, type UpdateTemplateInput } from "@/lib/schemas/others";
import { seedTemplates } from "@/lib/seed";

const TAB = "Templates";
const REQUIRED = ["id", "category", "title", "description", "kind", "url", "copy_url", "archived"];
type WriteResult = { ok: true; data: { id: string } } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string };

async function readSheet(): Promise<{ header: string[]; rowById: Map<string, number> } | { ok: false; code: "UPSTREAM"; message: string }> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 저장할 수 없어요." };
  const tab = (await readTabs([TAB]))[TAB] ?? { header: [], rows: [] };
  const missing = REQUIRED.filter((c) => !tab.header.includes(c));
  if (missing.length) return { ok: false, code: "UPSTREAM", message: `Templates 탭에 열이 없어요: ${missing.join(", ")}` };
  const rowById = new Map<string, number>();
  for (const row of tab.rows) {
    const id = (row.cells["id"] ?? "").trim();
    if (id && !rowById.has(id)) rowById.set(id, row.rowNumber);
  }
  return { header: tab.header, rowById };
}

/** 링크 추가. id는 T-YYYYMMDD-xxxx, 종류는 주소로 추정, order는 맨 뒤(999). */
export async function addTemplate(input: TemplateInput): Promise<WriteResult> {
  const sheet = await readSheet();
  if ("ok" in sheet) return sheet;
  const id = `T-${todayKST().replace(/-/g, "")}-${randomBytes(2).toString("hex")}`;
  await appendRow(TAB, sheet.header, { id, category: input.category, title: input.title, description: input.description, kind: guessTemplateKind(input.url), url: input.url, copy_url: input.copyUrl, owner_dept: "", archived: "FALSE", order: "999" });
  return { ok: true, data: { id } };
}

/** 링크 수정. 쓰기 직전에 id로 행을 다시 찾는다. */
export async function updateTemplate(input: UpdateTemplateInput): Promise<WriteResult> {
  const sheet = await readSheet();
  if ("ok" in sheet) return sheet;
  const rowNumber = sheet.rowById.get(input.id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  const headers = { [TAB]: sheet.header };
  await updateCells(headers, [
    { tab: TAB, rowNumber, column: "category", value: input.category },
    { tab: TAB, rowNumber, column: "title", value: input.title },
    { tab: TAB, rowNumber, column: "description", value: input.description },
    { tab: TAB, rowNumber, column: "kind", value: guessTemplateKind(input.url) },
    { tab: TAB, rowNumber, column: "url", value: input.url },
    { tab: TAB, rowNumber, column: "copy_url", value: input.copyUrl },
  ]);
  return { ok: true, data: { id: input.id } };
}

/** 보관(archived) 전환. 행은 지우지 않는다 — 시트에서 FALSE로 바꾸면 되살아난다. */
export async function setTemplateArchived(id: string, archived: boolean): Promise<WriteResult> {
  const sheet = await readSheet();
  if ("ok" in sheet) return sheet;
  const rowNumber = sheet.rowById.get(id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  await updateCells({ [TAB]: sheet.header }, [{ tab: TAB, rowNumber, column: "archived", value: archived ? "TRUE" : "FALSE" }]);
  return { ok: true, data: { id } };
}

export async function getTemplates(): Promise<TemplateItem[]> {
  if (!isSheetsConfigured()) return seedTemplates;
  const tabs = await readTabs([TAB]);
  const items: TemplateItem[] = [];
  for (const row of tabs[TAB]?.rows ?? []) {
    const parsed = TemplateRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:templates] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    if (r.archived) continue;
    items.push({ id: r.id, category: r.category, title: r.title, description: r.description, kind: r.kind, url: r.url, copyUrl: r.copy_url || null, ownerDept: r.owner_dept, order: r.order ?? 999 });
  }
  return items.sort((a, b) => a.category.localeCompare(b.category, "ko") || a.order - b.order);
}

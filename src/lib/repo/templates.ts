import "server-only";
// Templates 탭 → 자료함 (FN-A08 · A08a). 운영진 전용, 캐시 없음. category = 폴더명(자유 텍스트).
// 추가 · 수정 · 보관은 헤더 이름으로 열을 찾아 쓴다. owner_dept · order 열은 없는 시트도 허용(있을 때만 쓴다).
import { isSheetsConfigured } from "@/lib/env";
import { appendRow, readTabs, updateCells } from "@/lib/google/sheets";
import { groupTemplates, guessTemplateKind, nextTemplateId, TemplateRowSchema, type TemplateBoard, type TemplateItem, type TemplateSaveInput } from "@/lib/schemas/others";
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

/**
 * 양식 저장(FN-A08a): input.id가 있으면 수정(쓰기 직전에 id로 행을 다시 찾고 셀만 갱신), 없으면 추가(id = T-{3자리 순번}).
 * 종류가 비면 링크 주소로 추정한다. 순서가 비면 맨 뒤(999).
 */
export async function saveTemplate(input: TemplateSaveInput): Promise<WriteResult> {
  const sheet = await readSheet();
  if ("ok" in sheet) return sheet;
  const kind = input.kind || guessTemplateKind(input.url);
  if (input.id) {
    const rowNumber = sheet.rowById.get(input.id);
    if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
    const cells: [string, string][] = [
      ["category", input.category],
      ["title", input.title],
      ["description", input.description],
      ["kind", kind],
      ["url", input.url],
      ["copy_url", input.copyUrl],
    ];
    if (sheet.header.includes("owner_dept")) cells.push(["owner_dept", input.ownerDept]);
    if (sheet.header.includes("order") && input.order !== undefined) cells.push(["order", String(input.order)]);
    await updateCells(
      { [TAB]: sheet.header },
      cells.map(([column, value]) => ({ tab: TAB, rowNumber, column, value })),
    );
    return { ok: true, data: { id: input.id } };
  }
  const id = nextTemplateId([...sheet.rowById.keys()]);
  await appendRow(TAB, sheet.header, {
    id,
    category: input.category,
    title: input.title,
    description: input.description,
    kind,
    url: input.url,
    copy_url: input.copyUrl,
    owner_dept: input.ownerDept,
    archived: "FALSE",
    order: String(input.order ?? 999),
  });
  return { ok: true, data: { id } };
}

/** 보관(archived) 전환 · 되살리기. 행은 지우지 않는다. */
export async function setTemplateArchived(id: string, archived: boolean): Promise<WriteResult> {
  const sheet = await readSheet();
  if ("ok" in sheet) return sheet;
  const rowNumber = sheet.rowById.get(id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  await updateCells({ [TAB]: sheet.header }, [{ tab: TAB, rowNumber, column: "archived", value: archived ? "TRUE" : "FALSE" }]);
  return { ok: true, data: { id } };
}

async function readAll(): Promise<TemplateItem[]> {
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
    items.push({ id: r.id, category: r.category, title: r.title, description: r.description, kind: r.kind, url: r.url, copyUrl: r.copy_url || null, ownerDept: r.owner_dept, order: r.order ?? 999, archived: r.archived });
  }
  return items;
}

/** 보관하지 않은 양식 전체(폴더명 → 순서). 모집 화면이 지원서 양식을 찾을 때 쓴다. */
export async function getTemplates(): Promise<TemplateItem[]> {
  return (await readAll())
    .filter((t) => !t.archived)
    .sort((a, b) => a.category.localeCompare(b.category, "ko") || a.order - b.order);
}

/** 자료함 화면용: 폴더별 양식 · 자료 탭 · 보관함 (FN-A08). */
export async function getTemplateBoard(): Promise<TemplateBoard> {
  return groupTemplates(await readAll());
}

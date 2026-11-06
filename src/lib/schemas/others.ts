// Staff · History · Ledger · Templates 탭 (DSGN-02 §2.2 · 2.3 · 2.5 · 2.6)
import { z } from "zod";
import { Dept, sheetBool, sheetInt, sheetIntRequired, sheetMonth, sheetText, RESOURCE_ONLY_CATEGORIES, RESOURCE_TAB_CATEGORIES, TEMPLATE_FOLDER_MAX, TEMPLATE_KINDS } from "./common";

export const StaffRowSchema = z.object({
  id: z.string().trim().min(1),
  term: sheetIntRequired,
  name: z.string().trim().min(1).max(20),
  role: z.string().trim().min(1).max(20),
  dept: z.preprocess((v) => String(v ?? "").trim(), Dept.or(z.literal(""))),
  photo_file_id: sheetText,
  intro: sheetText.pipe(z.string().max(60)),
  order: sheetInt,
  active: sheetBool,
});
export type Staff = {
  id: string;
  term: number;
  name: string;
  role: string;
  dept: Dept | "";
  photoFileId: string | null;
  intro: string;
  order: number;
};

export const HistoryRowSchema = z.object({
  id: z.string().trim().min(1),
  year: sheetIntRequired,
  month: sheetInt,
  title: z.string().trim().min(1).max(80),
  description: sheetText,
  order: sheetInt,
});
export type HistoryItem = { id: string; year: number; month: number | null; title: string; description: string; order: number };

export const LedgerRowSchema = z.object({
  month: sheetMonth,
  income: sheetIntRequired,
  expense: sheetIntRequired,
  balance: sheetIntRequired,
  report_text: sheetText,
  published: sheetBool,
  updated_at: sheetText,
  author: sheetText,
});
export type LedgerEntry = { month: string; income: number; expense: number; balance: number; reportText: string; updatedAt: string; author: string };

export const TemplateRowSchema = z.object({
  id: z.string().trim().min(1),
  category: sheetText.pipe(z.string().min(1).max(TEMPLATE_FOLDER_MAX)),
  title: z.string().trim().min(1).max(80),
  description: sheetText,
  kind: z.enum(TEMPLATE_KINDS).catch("link"),
  url: z.string().trim().url(),
  copy_url: sheetText,
  owner_dept: sheetText,
  archived: sheetBool,
  order: sheetInt,
});
export type TemplateItem = {
  id: string;
  /** 폴더명(자유 텍스트). 드라이브 templates/<폴더명>/ 과 1:1 (FN-A08) */
  category: string;
  title: string;
  description: string;
  kind: (typeof TEMPLATE_KINDS)[number];
  url: string;
  copyUrl: string | null;
  ownerDept: string;
  order: number;
  archived: boolean;
};

// ── 자료함 편집 입력 (FN-A08a) ──
export const TEMPLATE_ID_RE = /^T-[A-Za-z0-9-]{3,}$/;

/** 구글 링크 주소로 종류를 추정한다. 모르면 link. */
export function guessTemplateKind(url: string): (typeof TEMPLATE_KINDS)[number] {
  if (/docs\.google\.com\/document/.test(url)) return "doc";
  if (/docs\.google\.com\/spreadsheets/.test(url)) return "sheet";
  if (/docs\.google\.com\/forms|forms\.gle\//.test(url)) return "form";
  if (/docs\.google\.com\/presentation/.test(url)) return "slide";
  if (/drive\.google\.com\/drive\/folders/.test(url)) return "folder";
  return "link";
}

const httpsUrl = z.string().trim().max(500).url("https://로 시작하는 주소를 넣어 주세요").refine((u) => u.startsWith("https://"), "https:// 주소만 넣을 수 있어요");

/** 양식 추가 · 수정 폼 입력. id가 있으면 수정, 없으면 추가. kind가 비면 주소로 추정한다. */
export const TemplateSaveInputSchema = z.object({
  id: z.string().regex(TEMPLATE_ID_RE).optional(),
  category: z.string().trim().min(1, "폴더를 정해 주세요").max(TEMPLATE_FOLDER_MAX, `폴더 이름은 ${TEMPLATE_FOLDER_MAX}자까지`),
  title: z.string().trim().min(1, "제목을 적어 주세요").max(60, "제목은 60자까지"),
  description: z.string().trim().max(120, "설명은 120자까지").default(""),
  kind: z.enum([...TEMPLATE_KINDS, ""]).default(""),
  url: httpsUrl,
  copyUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\//.test(v), "사본 링크는 https:// 주소만")
    .default(""),
  ownerDept: z.string().trim().max(20, "담당은 20자까지").default(""),
  order: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int("순서는 정수예요").min(0).max(9999).optional()),
});
export type TemplateSaveInput = z.infer<typeof TemplateSaveInputSchema>;

export const SetTemplateArchivedInputSchema = z.object({ id: z.string().regex(TEMPLATE_ID_RE), archived: z.boolean() });

/** 새 양식 id: T-{3자리 순번}(기존 짧은 숫자 id의 최대 + 1). 옛 형식(T-YYYYMMDD-xxxx)은 무시한다. */
export function nextTemplateId(ids: readonly string[]): string {
  let max = 0;
  for (const id of ids) {
    const m = /^T-(\d{1,4})$/.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `T-${String(max + 1).padStart(3, "0")}`;
}

export type TemplateFolder = { name: string; items: TemplateItem[] };
export type TemplateBoard = { folders: TemplateFolder[]; resources: TemplateItem[]; archived: TemplateItem[] };

const byOrder = (a: TemplateItem, b: TemplateItem) => a.order - b.order || a.title.localeCompare(b.title, "ko");

/** 자료함 화면용 묶음: 폴더(=category) 순서는 폴더 안 최소 order, 자료 탭은 RESOURCE_TAB_CATEGORIES, 보관은 따로. */
export function groupTemplates(all: readonly TemplateItem[]): TemplateBoard {
  const active = all.filter((t) => !t.archived);
  const folderMap = new Map<string, TemplateItem[]>();
  for (const t of active) {
    if ((RESOURCE_ONLY_CATEGORIES as readonly string[]).includes(t.category)) continue;
    folderMap.set(t.category, [...(folderMap.get(t.category) ?? []), t]);
  }
  const folders = [...folderMap.entries()]
    .map(([name, items]) => ({ name, items: items.sort(byOrder) }))
    .sort((a, b) => Math.min(...a.items.map((i) => i.order)) - Math.min(...b.items.map((i) => i.order)) || a.name.localeCompare(b.name, "ko"));
  const resources = active.filter((t) => (RESOURCE_TAB_CATEGORIES as readonly string[]).includes(t.category)).sort(byOrder);
  const archived = all.filter((t) => t.archived).sort(byOrder);
  return { folders, resources, archived };
}

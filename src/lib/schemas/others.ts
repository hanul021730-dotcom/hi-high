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

/* ── 운영진 임원진 관리(FN-A16 · SCR-A12): Staff 탭에 추가 · 수정 · 숨김 · 삭제 ── */
export const STAFF_TAB = "Staff";
export const STAFF_COLUMNS = ["id", "term", "name", "role", "dept", "photo_file_id", "intro", "order", "active"];
/** 화면에서 고르는 부서(공통 = 회장단). 홍보부는 예전 기수에도 있어 그대로 둔다 */
export const STAFF_DEPTS = ["공통", "봉사부", "문화부", "홍보부"] as const;
export type StaffAdminItem = Staff & { active: boolean };

/** 사진 칸: 드라이브 공유 링크를 붙여 넣어도 파일 id만 남긴다 */
export function driveFileId(v: string): string {
  const s = v.trim();
  if (!s) return "";
  const m = /\/d\/([\w-]{10,})/.exec(s) ?? /[?&]id=([\w-]{10,})/.exec(s);
  return m ? m[1]! : s;
}
const staffId = z.string().trim().regex(/^S-\d{3}-\d{2,3}$/, "id 형식이 아니에요");
const staffFormBool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
export const StaffSaveInputSchema = z.object({
  id: staffId.optional(), // 없으면 추가
  term: z.preprocess((v) => Number(v), z.number({ message: "기수를 적어 주세요" }).int("기수는 숫자예요").min(1, "기수를 적어 주세요").max(999)),
  name: z.string().trim().min(1, "이름을 적어 주세요").max(20, "이름은 20자까지"),
  role: z.string().trim().min(1, "직책을 적어 주세요").max(20, "직책은 20자까지"),
  dept: z.enum(STAFF_DEPTS, { message: "부서를 골라 주세요" }),
  photo: z.preprocess((v) => driveFileId(String(v ?? "")), z.string().max(120, "사진 링크가 너무 길어요").regex(/^[\w-]*$/, "드라이브 공유 링크나 파일 id를 넣어 주세요")),
  intro: z.string().trim().max(60, "한마디는 60자까지"),
  order: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int("순서는 정수예요").min(0).max(9999).optional()),
  active: staffFormBool,
});
export type StaffSaveInput = z.infer<typeof StaffSaveInputSchema>;
export const SetStaffActiveInputSchema = z.object({ id: staffId, active: z.boolean() });

/** 임원진 한 번에 추가 · 수정(BL-57, FN-A16a): 공개 조직도(/executives)의 9자리. 순서(order)는 이 순서대로 1~9 */
export const STAFF_SLOTS: readonly { role: string; dept: (typeof STAFF_DEPTS)[number] }[] = [
  { role: "회장", dept: "공통" },
  { role: "부회장", dept: "공통" },
  { role: "총무", dept: "공통" },
  { role: "봉사부장", dept: "봉사부" },
  { role: "봉사차장", dept: "봉사부" },
  { role: "문화부장", dept: "문화부" },
  { role: "문화차장", dept: "문화부" },
  { role: "홍보부장", dept: "홍보부" },
  { role: "홍보차장", dept: "홍보부" },
];
/** 9자리 밖 직책을 직접 적는 줄 수 */
export const STAFF_EXTRA_ROWS = 3;
const bulkRow = z.object({
  id: staffId.optional(), // 이미 있는 사람이면 수정
  role: z.string().trim().max(20, "직책은 20자까지"),
  dept: z.enum(STAFF_DEPTS, { message: "부서를 골라 주세요" }),
  name: z.string().trim().max(20, "이름은 20자까지"),
  intro: z.string().trim().max(60, "한마디는 60자까지"),
  photo: z.preprocess((v) => driveFileId(String(v ?? "")), z.string().max(120, "사진 링크가 너무 길어요").regex(/^[\w-]*$/, "드라이브 공유 링크나 파일 id를 넣어 주세요")),
  order: z.number().int().min(0).max(9999),
});
export const StaffBulkInputSchema = z
  .object({
    term: z.preprocess((v) => Number(v), z.number({ message: "기수를 적어 주세요" }).int("기수는 숫자예요").min(1, "기수를 적어 주세요").max(999)),
    rows: z.array(bulkRow).max(STAFF_SLOTS.length + STAFF_EXTRA_ROWS),
  })
  .superRefine((v, ctx) => {
    v.rows.forEach((r, i) => {
      if (r.name && !r.role) ctx.addIssue({ code: "custom", path: ["rows", i, "role"], message: `${r.name}의 직책을 적어 주세요` });
    });
  });
export type StaffBulkInput = z.infer<typeof StaffBulkInputSchema>;
export const DeleteStaffInputSchema = z.object({ id: staffId });

/** 새 id: S-{기수 3자리}-{그 기수 순번 2자리}(기존 중 최대 + 1) */
export function nextStaffId(term: number, ids: readonly string[]): string {
  const prefix = `S-${String(term).padStart(3, "0")}-`;
  let max = 0;
  for (const id of ids) if (id.startsWith(prefix)) max = Math.max(max, Number(id.slice(prefix.length)) || 0);
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}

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

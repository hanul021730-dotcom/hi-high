// Staff · History · Ledger · Templates 탭 (DSGN-02 §2.2 · 2.3 · 2.5 · 2.6)
import { z } from "zod";
import { Dept, sheetBool, sheetInt, sheetIntRequired, sheetMonth, sheetText, TEMPLATE_CATEGORIES, TEMPLATE_KINDS } from "./common";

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
  category: z.enum(TEMPLATE_CATEGORIES).catch("운영"),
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
  category: (typeof TEMPLATE_CATEGORIES)[number];
  title: string;
  description: string;
  kind: (typeof TEMPLATE_KINDS)[number];
  url: string;
  copyUrl: string | null;
  ownerDept: string;
  order: number;
};

// ── 자료함 편집 입력 (FN-A08, BL-32) ──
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

export const TemplateInputSchema = z.object({
  category: z.enum(TEMPLATE_CATEGORIES, { message: "분류를 골라 주세요" }),
  title: z.string().trim().min(1, "제목을 적어 주세요").max(80, "제목은 80자까지"),
  description: z.string().trim().max(200, "설명은 200자까지"),
  url: httpsUrl,
  copyUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\//.test(v), "사본 링크는 https:// 주소만")
    .default(""),
});
export type TemplateInput = z.infer<typeof TemplateInputSchema>;

export const UpdateTemplateInputSchema = TemplateInputSchema.extend({ id: z.string().regex(TEMPLATE_ID_RE) });
export type UpdateTemplateInput = z.infer<typeof UpdateTemplateInputSchema>;

export const SetTemplateArchivedInputSchema = z.object({ id: z.string().regex(TEMPLATE_ID_RE), archived: z.boolean() });

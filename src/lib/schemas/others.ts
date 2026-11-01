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

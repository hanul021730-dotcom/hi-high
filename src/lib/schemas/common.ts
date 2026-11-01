// 시트 공통 enum · 셀 변환기 (DSGN-02 §1)
import { z } from "zod";

export const DEPTS = ["홍보부", "문화부", "봉사부", "공통"] as const;
export const Dept = z.enum(DEPTS);
export type Dept = z.infer<typeof Dept>;

export const ACTIVITY_TYPES = ["카드뉴스", "기획", "봉사", "버킷", "기타"] as const;
export const ActivityType = z.enum(ACTIVITY_TYPES);
export type ActivityType = z.infer<typeof ActivityType>;

export const TEMPLATE_CATEGORIES = ["운영", "에이전트", "리크루팅", "행사", "회계", "홍보"] as const;
export const TEMPLATE_KINDS = ["doc", "sheet", "form", "slide", "folder", "link"] as const;

/** 체크박스 셀: "TRUE"/"FALSE"(빈칸은 FALSE) → boolean */
export const sheetBool = z
  .string()
  .default("")
  .transform((v) => v.trim().toUpperCase() === "TRUE");

/** 숫자 셀: "3,180,106" · "" 허용 */
export const sheetInt = z
  .string()
  .default("")
  .transform((v, ctx) => {
    const cleaned = v.replace(/[,\s원]/g, "");
    if (cleaned === "") return undefined;
    const n = Number(cleaned);
    if (!Number.isInteger(n)) {
      ctx.addIssue({ code: "custom", message: `정수가 아님: ${v}` });
      return z.NEVER;
    }
    return n;
  });

/** 필수 숫자 셀 */
export const sheetIntRequired = sheetInt.pipe(z.number().int());

export const sheetDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD 형식이어야 해요");
export const sheetMonth = z.string().regex(/^\d{4}-\d{2}$/, "YYYY-MM 형식이어야 해요");
export const sheetText = z.string().default("").transform((v) => v.trim());
export const sheetUrl = z.string().trim().url();

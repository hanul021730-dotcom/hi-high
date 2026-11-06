// Reviews 탭 · 부서별 후기 (홈 후기 띠, 운영진 후기 관리). 이름은 가린 형태(예: 민**)로만 받는다.
import { z } from "zod";
import { sheetBool, sheetText } from "./common";

export const REVIEW_TAB = "Reviews";
export const REVIEW_ID_RE = /^R-\d{8}-[0-9a-f]{4}$/;
export const REVIEW_DEPTS = ["봉사부", "문화부", "홍보부"] as const;
export const ReviewDept = z.enum(REVIEW_DEPTS);
export type ReviewDept = z.infer<typeof ReviewDept>;

const NAME_RE = /^[가-힣A-Za-z]{1,4}\*{0,3}$/;

export const ReviewInputSchema = z.object({
  dept: ReviewDept,
  name: z.string().trim().min(1, "이름을 적어 주세요").max(7).regex(NAME_RE, "이름은 성 또는 첫 글자 + **처럼 가려서 적어 주세요 (예: 민**)"),
  term: z.coerce.number().int().min(1, "기수를 적어 주세요").max(99),
  body: z.string().trim().min(10, "10자 이상 적어 주세요").max(300, "300자까지 적을 수 있어요"),
});
export type ReviewInput = z.infer<typeof ReviewInputSchema>;

export const ReviewRowSchema = z.object({
  id: z.string().regex(REVIEW_ID_RE),
  created_at: sheetText,
  dept: ReviewDept,
  name: z.string().trim().min(1),
  term: z.coerce.number().int().min(1),
  body: z.string().trim().min(1),
  hidden: sheetBool,
});

export type Review = { id: string; createdAt: string; dept: ReviewDept; name: string; term: number; body: string; hidden: boolean };

export const SetReviewHiddenInputSchema = z.object({ id: z.string().regex(REVIEW_ID_RE), hidden: z.boolean() });

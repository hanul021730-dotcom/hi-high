// Reviews 탭 · 활동 후기 (홈 후기 띠, 운영진 후기 관리). 이름은 가린 형태(예: 민**)로만 받는다.
// 2026-11-20(BL-78): 부서별 부원 후기 → 활동에 참여한 사람의 후기(봉사 · 버킷, 활동 이름). 예전 부서 후기 행(kind 빈칸)은 홈에 안 나오고 운영진 목록에만 남는다.
import { z } from "zod";
import { sheetBool, sheetText } from "./common";

export const REVIEW_TAB = "Reviews";
export const REVIEW_ID_RE = /^R-\d{8}-[0-9a-f]{4}$/;
export const REVIEW_DEPTS = ["봉사부", "문화부", "홍보부"] as const;
export const ReviewDept = z.enum(REVIEW_DEPTS);
export type ReviewDept = z.infer<typeof ReviewDept>;
export const REVIEW_KINDS = ["봉사", "버킷"] as const;
export const ReviewKind = z.enum(REVIEW_KINDS);
export type ReviewKind = z.infer<typeof ReviewKind>;

const NAME_RE = /^[가-힣A-Za-z]{1,4}\*{0,3}$/;

export const ReviewInputSchema = z.object({
  kind: ReviewKind,
  activity: z.string().trim().max(40, "활동 이름은 40자까지예요").default(""),
  name: z.string().trim().min(1, "이름을 적어 주세요").max(7).regex(NAME_RE, "이름은 성 또는 첫 글자 + **처럼 가려서 적어 주세요 (예: 민**)"),
  // 기수는 선택(빈칸이면 0 = 표시 안 함)
  term: z.preprocess((v) => (v === null || v === undefined || String(v).trim() === "" ? 0 : v), z.coerce.number().int().min(0).max(99, "기수는 99까지예요")),
  body: z.string().trim().min(10, "10자 이상 적어 주세요").max(300, "300자까지 적을 수 있어요"),
});
export type ReviewInput = z.infer<typeof ReviewInputSchema>;

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
export const ReviewRowSchema = z.object({
  id: z.string().regex(REVIEW_ID_RE),
  created_at: sheetText,
  kind: z.preprocess(blankToUndefined, ReviewKind.optional()),
  activity: sheetText,
  dept: z.preprocess(blankToUndefined, ReviewDept.optional()),
  name: z.string().trim().min(1),
  term: z.preprocess((v) => blankToUndefined(v) ?? "0", z.coerce.number().int().min(0)),
  body: z.string().trim().min(1),
  hidden: sheetBool,
});

/** kind가 null이면 예전 부서 후기(dept) — 홈에 나오지 않는다. term 0 = 기수 표시 안 함. */
export type Review = { id: string; createdAt: string; kind: ReviewKind | null; activity: string; dept: ReviewDept | null; name: string; term: number; body: string; hidden: boolean };

/** 카드 아래 한 줄: "연탄 나눔 봉사 · 12기" / "버킷 활동". */
export function reviewCaption(r: Pick<Review, "kind" | "activity" | "term">): string {
  const what = r.activity || (r.kind ? `${r.kind} 활동` : "");
  return [what, r.term > 0 ? `${r.term}기` : ""].filter(Boolean).join(" · ");
}

export const SetReviewHiddenInputSchema = z.object({ id: z.string().regex(REVIEW_ID_RE), hidden: z.boolean() });
export const DeleteReviewInputSchema = z.object({ id: z.string().regex(REVIEW_ID_RE) });

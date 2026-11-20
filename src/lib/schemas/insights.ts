// Insights · InsightsPosts 탭 (DSGN-02 §2.14 · §2.15) · 기수별 지원자 수 설정 (FN-A19)
// 두 탭은 Apps Script(Insights.gs)가 매일 새벽 채운다. 사이트는 읽기만 한다(운영진 화면 SCR-A15).
import { z } from "zod";
import { parseDate } from "@/lib/format";

export const INSIGHTS_TAB = "Insights";
export const INSIGHT_POSTS_TAB = "InsightsPosts";
/** 지난 기수 지원자 수(Config). 형식 "10:148, 11:152, 12:137". 시트 Applicants보다 우선한다. */
export const APPLICANT_COUNTS_KEY = "applicant_counts";

/** 숫자 셀: 빈칸 · 쉼표 허용. 숫자가 아니면 null(그 값만 비우고 행은 살린다). */
const metric = z
  .string()
  .default("")
  .transform((v) => {
    const cleaned = v.replace(/[,\s]/g, "");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
  });

const sheetDate = z
  .string()
  .trim()
  .refine((v) => parseDate(v) !== null, "날짜 형식(YYYY-MM-DD)이 아니에요");

/** Insights: 하루 한 줄. date = 잰 날(어제), followers = 수집 시각의 팔로워 수. */
export const InsightDayRowSchema = z.object({
  date: sheetDate,
  followers: metric,
  views: metric,
  reach: metric,
  interactions: metric,
});
export type InsightDay = z.infer<typeof InsightDayRowSchema>;

/** InsightsPosts: 게시물 한 줄. posted_at = 올린 날(서울). 숫자는 마지막 수집 때 값(누적). */
export const InsightPostRowSchema = z.object({
  id: z.string().trim().min(1, "id가 비어 있어요"),
  posted_at: sheetDate,
  permalink: z.string().trim().default(""),
  likes: metric,
  comments: metric,
  views: metric,
  reach: metric,
  saves: metric,
  shares: metric,
});
export type InsightPostRow = z.infer<typeof InsightPostRowSchema>;
export type InsightPost = { id: string; postedAt: string; permalink: string; likes: number | null; comments: number | null; views: number | null; reach: number | null; saves: number | null; shares: number | null };

/** 지원자 수 입력: "10:148, 11:152" · "10기 148명" · 줄바꿈 모두 받는다. 잘못된 조각이 있으면 에러. */
export function parseApplicantCounts(raw: string): { ok: true; counts: Record<string, number> } | { ok: false; message: string } {
  const counts: Record<string, number> = {};
  const parts = raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    const m = /^(\d{1,3})\s*기?\s*[:：=]?\s*(\d{1,5})\s*명?$/.exec(part);
    if (!m) return { ok: false, message: `“${part.slice(0, 20)}”을(를) 읽지 못했어요. “10:148”처럼 적어 주세요.` };
    counts[String(Number(m[1]))] = Number(m[2]);
  }
  return { ok: true, counts };
}

/** 저장 형식으로: 기수 순서 "10:148, 11:152". */
export function formatApplicantCounts(counts: Record<string, number>): string {
  return Object.keys(counts)
    .sort((a, b) => Number(a) - Number(b))
    .map((t) => `${t}:${counts[t]}`)
    .join(", ");
}

export const ApplicantCountsInputSchema = z.object({
  applicant_counts: z.string().max(400, "400자까지 적을 수 있어요").default(""),
});

import "server-only";
// Insights · InsightsPosts 탭 + Config applicant_counts → 운영진 인사이트(FN-A19). 캐시 없음(운영진 화면).
// 인스타 숫자는 Apps Script(Insights.gs)가 매일 쓴다. 사이트는 두 탭을 읽기만 하고, 지원자 수 설정 한 줄만 쓴다.
import { isSheetsConfigured } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { hasTab, readTabs, sheetUrl, type SheetTab } from "@/lib/google/sheets";
import { mergeTermCounts, type TermCount } from "@/lib/insights";
import { APPLICANT_COUNTS_KEY, formatApplicantCounts, INSIGHT_POSTS_TAB, INSIGHTS_TAB, InsightDayRowSchema, InsightPostRowSchema, parseApplicantCounts, type InsightDay, type InsightPost } from "@/lib/schemas/insights";
import { seedInsights } from "@/lib/seed";
import { countApplicantsByTerm } from "./applicants";
import { getConfigValueFresh, setConfigValue } from "./config";

export type InsightsData = {
  days: InsightDay[];
  posts: InsightPost[];
  terms: TermCount[];
  /** 설정에 적힌 지난 기수 지원자 수(입력 칸 기본값). */
  applicantCountsText: string;
  /** 마지막으로 하루 기록이 들어온 날. 없으면 "". */
  lastRecorded: string;
  warnings: string[];
  /** 사이트가 읽는 스프레드시트 주소(탭이 없을 때 어느 시트인지 확인하라고). 예시 모드면 "". */
  sheetLink: string;
  sample: boolean;
};

function readDays(tab: SheetTab | undefined): InsightDay[] {
  const byDate = new Map<string, InsightDay>();
  for (const row of tab?.rows ?? []) {
    const parsed = InsightDayRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:insights] invalid day row", { row: row.rowNumber, date: row.cells["date"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    byDate.set(parsed.data.date, parsed.data); // 같은 날이 두 줄이면 아래 줄(나중 기록)
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function readPosts(tab: SheetTab | undefined): InsightPost[] {
  const byId = new Map<string, InsightPost>();
  for (const row of tab?.rows ?? []) {
    const parsed = InsightPostRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:insights] invalid post row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    byId.set(r.id, { id: r.id, postedAt: r.posted_at, permalink: r.permalink, likes: r.likes, comments: r.comments, views: r.views, reach: r.reach, saves: r.saves, shares: r.shares });
  }
  return [...byId.values()];
}

function configCounts(raw: string): Record<string, number> {
  const parsed = parseApplicantCounts(raw);
  if (parsed.ok) return parsed.counts;
  console.warn("[repo:insights] applicant_counts를 읽지 못했어요", parsed.message);
  return {};
}

/** 있는 탭만 읽는다(없는 탭을 부르면 시트 API가 400으로 전체를 실패시킨다). */
async function readInsightTabs(): Promise<Record<string, SheetTab>> {
  const present = (await Promise.all([INSIGHTS_TAB, INSIGHT_POSTS_TAB].map(async (t) => ((await hasTab(t)) ? t : null)))).filter((t): t is string => t !== null);
  return present.length ? readTabs(present) : {};
}

export async function getInsights(): Promise<InsightsData> {
  if (!isSheetsConfigured()) {
    const seed = seedInsights(todayKST());
    return { days: seed.days, posts: seed.posts, terms: mergeTermCounts(seed.applicantCounts, {}), applicantCountsText: formatApplicantCounts(seed.applicantCounts), lastRecorded: seed.days.at(-1)?.date ?? "", warnings: [], sheetLink: "", sample: true };
  }
  // 세 가지를 따로 읽는다: 탭 하나가 없거나(시트 API는 없는 탭을 부르면 400) 실패해도 나머지는 보여 준다.
  const warnings: string[] = [];
  const failed = (what: string, error: unknown) => {
    console.warn(`[repo:insights] ${what} 읽기 실패`, error instanceof Error ? error.message : error);
    warnings.push(`${what}을(를) 읽지 못했어요.`);
  };
  const [tabs, raw, sheet] = await Promise.all([
    readInsightTabs().catch((error: unknown) => {
      failed("Insights · InsightsPosts 탭", error);
      return {} as Record<string, SheetTab>;
    }),
    getConfigValueFresh(APPLICANT_COUNTS_KEY).catch((error: unknown) => {
      failed("지난 기수 지원자 수(Config)", error);
      return "";
    }),
    countApplicantsByTerm().catch((error: unknown) => {
      failed("Applicants 탭", error);
      return { counts: {} as Record<string, number>, error: undefined };
    }),
  ]);
  if (!tabs[INSIGHTS_TAB]?.header.length)
    warnings.push("사이트가 읽는 시트에 Insights 탭이 없어요. Apps Script의 SHEET_ID가 이 시트와 같은지 확인하고 collectInsightsDaily를 실행해 주세요(아래 ‘사이트가 읽는 시트’ 링크).");
  if (sheet.error) warnings.push(`지원자 수를 세지 못했어요: ${sheet.error}`);
  const days = readDays(tabs[INSIGHTS_TAB]);
  const counts = configCounts(raw);
  return { days, posts: readPosts(tabs[INSIGHT_POSTS_TAB]), terms: mergeTermCounts(counts, sheet.counts), applicantCountsText: formatApplicantCounts(counts), lastRecorded: days.at(-1)?.date ?? "", warnings, sheetLink: sheetUrl(null), sample: false };
}

/** 지난 기수 지원자 수 저장(운영진 액션 전용 — 호출자는 requireAdmin 이후). 정리된 형식으로 저장한다. */
export async function saveApplicantCounts(raw: string): Promise<{ ok: true; changed: boolean } | { ok: false; message: string }> {
  const parsed = parseApplicantCounts(raw);
  if (!parsed.ok) return parsed;
  const value = formatApplicantCounts(parsed.counts);
  if ((await getConfigValueFresh(APPLICANT_COUNTS_KEY)) === value) return { ok: true, changed: false };
  await setConfigValue(APPLICANT_COUNTS_KEY, value);
  return { ok: true, changed: true };
}

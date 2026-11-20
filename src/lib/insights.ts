// SCR-A15 인사이트 (FN-A19): 시트 값 → 월별 · 기수별 묶음. 순수 함수만(테스트: insights.test.ts).
import { shiftMonth } from "./format";
import type { InsightDay, InsightPost } from "./schemas/insights";

export type MonthStat = {
  month: string; // YYYY-MM
  posts: number;
  likes: number;
  comments: number;
  /** 그 달에 올린 게시물들의 조회수 합(게시물 기준, 지난 달도 나온다). 값이 하나도 없으면 null. */
  postViews: number | null;
  /** 계정 전체 하루 조회수 합(매일 기록한 날만). 기록이 없으면 null. */
  accountViews: number | null;
  /** 그 달 마지막 기록의 팔로워 수. 기록이 없으면 null. */
  followers: number | null;
  /** 기록한 날 수(계정 조회수 · 팔로워가 일부 날만인지 알리려고). */
  recordedDays: number;
};

/** 끝 달(포함)부터 거슬러 n개월, 오래된 달이 앞. */
export function lastMonths(endMonth: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftMonth(endMonth, i - (n - 1)));
}

export function monthlyStats(posts: InsightPost[], days: InsightDay[], months: string[]): MonthStat[] {
  return months.map((month) => {
    const ps = posts.filter((p) => p.postedAt.startsWith(month));
    const ds = days.filter((d) => d.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
    const views = ps.map((p) => p.views).filter((v): v is number => v !== null);
    const dayViews = ds.map((d) => d.views).filter((v): v is number => v !== null);
    const followers = ds.map((d) => d.followers).filter((v): v is number => v !== null);
    return {
      month,
      posts: ps.length,
      likes: ps.reduce((s, p) => s + (p.likes ?? 0), 0),
      comments: ps.reduce((s, p) => s + (p.comments ?? 0), 0),
      postViews: views.length ? views.reduce((s, v) => s + v, 0) : null,
      accountViews: dayViews.length ? dayViews.reduce((s, v) => s + v, 0) : null,
      followers: followers.length ? followers[followers.length - 1]! : null,
      recordedDays: ds.length,
    };
  });
}

export type TermCount = { term: string; count: number; source: "config" | "sheet" };

/**
 * 기수별 지원자 수: 설정값(지난 기수, 운영진 입력)이 있으면 그 값, 없으면 Applicants 탭에서 센 값.
 * 30일 정리로 이름이 지워진 행도 한 명으로 센다(행은 남는다). 기수 순서.
 */
export function mergeTermCounts(fromConfig: Record<string, number>, fromSheet: Record<string, number>): TermCount[] {
  const terms = new Set([...Object.keys(fromConfig), ...Object.keys(fromSheet)]);
  return [...terms]
    .filter((t) => /^\d+$/.test(t))
    .sort((a, b) => Number(a) - Number(b))
    .map((term) => (term in fromConfig ? { term, count: fromConfig[term]!, source: "config" as const } : { term, count: fromSheet[term] ?? 0, source: "sheet" as const }));
}

/** 직전 기수와 비교 문구용: 배수(소수 둘째 자리) · 차이. 이전 값이 0이면 배수 없음. */
export function compareToPrevious(current: number, previous: number): { ratio: number | null; diff: number } {
  return { ratio: previous > 0 ? Math.round((current / previous) * 100) / 100 : null, diff: current - previous };
}

/** "1.24배 · 29명 많아요" / "0.90배 · 15명 적어요" / "같아요" */
export function compareText(current: number, previous: number): string {
  const { ratio, diff } = compareToPrevious(current, previous);
  if (diff === 0) return "같아요";
  const amount = `${Math.abs(diff).toLocaleString("ko-KR")}명 ${diff > 0 ? "많아요" : "적어요"}`;
  return ratio === null ? amount : `${ratio.toFixed(2)}배 · ${amount}`;
}

/** 전달 대비 변화: +12 / −3 / null(비교할 값 없음). */
export function delta(current: number | null, previous: number | null): number | null {
  return current === null || previous === null ? null : current - previous;
}

/** 큰 숫자를 짧게: 1234 → "1,234", 12500 → "1.3만". 막대 위 라벨용. */
export function shortNumber(n: number): string {
  if (n >= 10000) return `${(Math.round(n / 1000) / 10).toLocaleString("ko-KR")}만`;
  return n.toLocaleString("ko-KR");
}

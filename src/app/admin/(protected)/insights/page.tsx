// SCR-A15 인사이트 (FN-A19, FN-A19a, BL-76, BL-83): 월별 인스타 반응 · 팔로워 + 기수별 지원자 비교 + 기수별 활동 신청 추이. 운영진만, 캐시 없음.
// 활동 신청 추이는 신청 사이트(hihigh-apply) GET /stats/seasons 의 기수별 합계(숫자만)를 서버에서 읽는다. 못 읽어도 그 칸만 안내로 바뀐다.
// 인스타 숫자는 Apps Script(Insights.gs)가 매일 새벽 Insights · InsightsPosts 탭에 쌓은 값을 읽기만 한다(사이트는 인스타 API를 부르지 않는다).
// 노출 수(impressions)는 2025-04 인스타 API에서 없어져 '조회수(views)'로 보여 준다.
// 그래프는 서버에서 그리는 막대(InsightBars) — 클라이언트 JS 없음. 같은 숫자를 '표로 보기'에서도 볼 수 있다.
// 기간: [최근 12개월](기본) 또는 연도 칩(?year=2026 → 그 해 1~12월 + 합계 줄). 한눈에 보기 4칸은 기간과 상관없이 지금 기준.
import type { Metadata } from "next";
import Link from "next/link";
import { InsightBars, type Bar } from "@/components/admin/insight-bars";
import { seasonPoints, seasonSummary } from "@/lib/apply-stats";
import { formatKoreanDate, thisMonthKST, todayKST } from "@/lib/format";
import { availableYears, compareText, delta, lastMonths, monthlyStats, monthsOfYear, periodSummary, type MonthStat } from "@/lib/insights";
import { getApplySeasonStats } from "@/lib/repo/apply-stats";
import { getInsights } from "@/lib/repo/insights";
import { saveApplicantCountsFormAction } from "./actions";
import styles from "./insights.module.css";

export const metadata: Metadata = { title: "인사이트", robots: { index: false, follow: false } };

const MONTHS = 12;
const n = (v: number | null) => (v === null ? "—" : v.toLocaleString("ko-KR"));
const monthLabel = (month: string) => `${Number(month.slice(5))}월`;
const monthLong = (month: string) => `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;

function signed(v: number | null, unit = ""): string {
  if (v === null) return "";
  if (v === 0) return "변화 없음";
  return `${v > 0 ? "▲" : "▼"} ${Math.abs(v).toLocaleString("ko-KR")}${unit}`;
}

function bars(stats: MonthStat[], pick: (s: MonthStat) => number | null, unit: string): Bar[] {
  return stats.map((s) => {
    const value = pick(s);
    return { key: s.month, label: String(Number(s.month.slice(5))), value, detail: `${monthLong(s.month)} · ${value === null ? "기록 없음" : `${value.toLocaleString("ko-KR")}${unit}`}` };
  });
}

export default async function AdminInsights({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; year?: string }> }) {
  const [data, sp, applyStats] = await Promise.all([getInsights(), searchParams, getApplySeasonStats()]);
  const thisMonth = thisMonthKST();
  const years = availableYears(data.posts, data.days, thisMonth.slice(0, 4));
  const year = sp.year && years.includes(sp.year) ? sp.year : null; // null = 최근 12개월
  const recent = monthlyStats(data.posts, data.days, lastMonths(thisMonth, MONTHS));
  const stats = year ? monthlyStats(data.posts, data.days, monthsOfYear(year)) : recent;
  const shown = stats.filter((s) => s.month <= thisMonth); // 올해의 아직 안 온 달은 표에서 뺀다(그래프는 빈 칸)
  const summary = year ? periodSummary(shown, data.days) : null;
  const cur = recent.at(-1)!;
  const prev = recent.at(-2)!;
  const latestFollowers = data.days.findLast((d) => d.followers !== null)?.followers ?? null;
  // BL-81: 팔로워는 기록을 시작한 달부터만 막대가 있어 빈 막대가 오류처럼 보이지 않게 시작 달을 알려 준다
  const followersFrom = data.days.find((d) => d.followers !== null)?.date.slice(0, 7) ?? null;
  const monthAgo = data.days.findLast((d) => d.followers !== null && d.date <= shiftDays(todayKST(), -30))?.followers ?? null;
  const lastTerm = data.terms.at(-1);
  const prevTerm = data.terms.at(-2);
  const hasAccountViews = stats.some((s) => s.accountViews !== null);

  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>인사이트</h1>
        </div>
        <div className="admin-top-actions">
          <span className={`status-pill ${data.lastRecorded ? "" : "warning"}`}>{data.lastRecorded ? `인스타 마지막 기록 ${formatKoreanDate(data.lastRecorded)}` : "인스타 기록 없음"}</span>
        </div>
      </header>
      {sp.msg && (
        <div className="admin-message" role="status">
          {sp.msg}
        </div>
      )}
      {sp.error && (
        <div className="admin-alert" role="alert">
          {sp.error}
        </div>
      )}
      {data.warnings.map((w) => (
        <div key={w} className="admin-alert" role="note">
          {w}
        </div>
      ))}
      {data.warnings.length > 0 && data.sheetLink && (
        <div className="admin-alert" role="note">
          <a href={data.sheetLink} target="_blank" rel="noopener noreferrer">
            사이트가 읽는 시트 열기
          </a>{" "}
          — Apps Script가 기록한 시트와 같은 파일인지 확인해 주세요.
        </div>
      )}

      <div className="admin-content">
        <section className={styles.tiles} aria-label="한눈에 보기">
          <div className={styles.tile}>
            <span>팔로워</span>
            <strong>{n(latestFollowers)}</strong>
            <small>{monthAgo !== null ? `30일 전보다 ${signed(delta(latestFollowers, monthAgo), "명")}` : "매일 기록이 쌓이면 변화가 보여요"}</small>
          </div>
          <div className={styles.tile}>
            <span>{monthLabel(cur.month)} 게시물 좋아요</span>
            <strong>{n(cur.likes)}</strong>
            <small>
              게시물 {cur.posts}개 · {monthLabel(prev.month)}보다 {signed(delta(cur.likes, prev.likes)) || "—"}
            </small>
          </div>
          <div className={styles.tile}>
            <span>{monthLabel(cur.month)} 게시물 조회수</span>
            <strong>{n(cur.postViews)}</strong>
            <small>{signed(delta(cur.postViews, prev.postViews)) ? `${monthLabel(prev.month)}보다 ${signed(delta(cur.postViews, prev.postViews))}` : "그 달에 올린 게시물 기준"}</small>
          </div>
          <div className={styles.tile}>
            <span>{lastTerm ? `${lastTerm.term}기 지원자` : "지원자"}</span>
            <strong>{lastTerm ? `${lastTerm.count.toLocaleString("ko-KR")}명` : "—"}</strong>
            <small>{lastTerm && prevTerm ? `${prevTerm.term}기보다 ${compareText(lastTerm.count, prevTerm.count)}` : "지난 기수 숫자를 아래에 적어 주세요"}</small>
          </div>
        </section>

        <section className="admin-panel" aria-labelledby="ig-title">
          <div className={styles.panelHead}>
            <h2 id="ig-title">월별 인스타그램</h2>
            <nav className={styles.periods} aria-label="기간">
              <Link href="/admin/insights" aria-current={year ? undefined : "page"} scroll={false}>
                최근 12개월
              </Link>
              {years.map((y) => (
                <Link key={y} href={`/admin/insights?year=${y}`} aria-current={year === y ? "page" : undefined} scroll={false}>
                  {y}년
                </Link>
              ))}
            </nav>
          </div>
          {summary && (
            <p className={styles.summary}>
              <b>{year}년 합계</b> 게시물 {summary.posts.toLocaleString("ko-KR")}개 · 좋아요 {summary.likes.toLocaleString("ko-KR")} · 게시물 조회수 {n(summary.postViews)}
              {summary.followersFrom !== null && summary.followersTo !== null && ` · 팔로워 ${n(summary.followersFrom)} → ${n(summary.followersTo)}명`}
            </p>
          )}
          <p>
            {year ? `${year}년 1~12월` : `최근 ${MONTHS}개월`}. 좋아요 · 조회수는 <b>그 달에 올린 게시물</b>의 지금까지 누적 숫자예요(지난 달도 바로 나와요). 팔로워는 매일 기록한 값 중 그 달 마지막 날 값이라 기록을 시작한 달부터
            보여요. 인스타가 2025년 4월에 ‘노출 수’를 없애서 ‘조회수’로 봐요.
          </p>
          <div className={styles.charts}>
            <InsightBars caption="게시물 좋아요 · 월" unit="개" bars={bars(stats, (s) => (s.posts ? s.likes : null), "개")} />
            <InsightBars caption="게시물 조회수 · 월" unit="회" bars={bars(stats, (s) => s.postViews, "회")} />
            <InsightBars caption="팔로워 (월말) · 월" unit="명" bars={bars(stats, (s) => s.followers, "명")} note={followersFrom ? `${monthLong(followersFrom)}부터 기록` : undefined} />
          </div>
          <details className={styles.table}>
            <summary>표로 보기</summary>
            <div className={styles.scroll}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">달</th>
                    <th scope="col">게시물</th>
                    <th scope="col">좋아요</th>
                    <th scope="col">댓글</th>
                    <th scope="col">게시물 조회수</th>
                    {hasAccountViews && <th scope="col">계정 조회수</th>}
                    <th scope="col">팔로워(월말)</th>
                  </tr>
                </thead>
                <tbody>
                  {[...shown].reverse().map((s) => (
                    <tr key={s.month}>
                      <th scope="row">{monthLong(s.month)}</th>
                      <td>{s.posts}</td>
                      <td>{n(s.posts ? s.likes : null)}</td>
                      <td>{n(s.posts ? s.comments : null)}</td>
                      <td>{n(s.postViews)}</td>
                      {hasAccountViews && <td>{s.accountViews === null ? "—" : `${n(s.accountViews)} (${s.recordedDays}일)`}</td>}
                      <td>{n(s.followers)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>

        <section className="admin-panel" id="applicants" aria-labelledby="ap-title">
          <h2 id="ap-title">기수별 지원자</h2>
          <p>지난 기수는 아래 칸에 적은 숫자, 적지 않은 기수는 사이트로 받은 지원서(지원자 관리)를 세요. 지원서를 정리해도 숫자는 그대로예요.</p>
          {data.terms.length ? (
            <div className={styles.termGrid}>
              <InsightBars caption="기수별 총 지원자" unit="명" bars={data.terms.map((t) => ({ key: t.term, label: `${t.term}기`, value: t.count, detail: `${t.term}기 · ${t.count.toLocaleString("ko-KR")}명` }))} />
              <ol className={styles.compare}>
                {data.terms.map((t, i) => {
                  const before = data.terms[i - 1];
                  return (
                    <li key={t.term}>
                      <b>{t.term}기</b> {t.count.toLocaleString("ko-KR")}명{t.source === "sheet" && <span className={styles.tag}>지원서 집계</span>}
                      {before && (
                        <small>
                          {before.term}기보다 {compareText(t.count, before.count)}
                        </small>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <p className="muted">아직 숫자가 없어요. 아래에 지난 기수 지원자 수를 적어 주세요.</p>
          )}
          <form action={saveApplicantCountsFormAction} className={styles.countsForm}>
            <label>
              지난 기수 지원자 수 (기수:명, 쉼표로 — 예: 10:148, 11:152, 12:137)
              <input name="applicant_counts" defaultValue={data.applicantCountsText} placeholder="10:148, 11:152, 12:137" maxLength={400} />
            </label>
            <button className="button button-dark" type="submit">
              저장
            </button>
          </form>
        </section>

        <section className="admin-panel" id="apply-trend" aria-labelledby="at-title">
          <h2 id="at-title">기수별 활동 신청</h2>
          <p>신청 사이트에서 받은 활동 신청 건수예요(취소 · 대타 필요 빼고). 기수 리셋 때 그 기수 숫자가 저장되고, 마지막 막대는 지금 쌓이는 중인 기수예요.</p>
          {applyStats.ok ? (
            <div className={styles.termGrid}>
              <InsightBars
                caption="기수별 활동 신청 건수"
                unit="건"
                bars={seasonPoints(applyStats.stats).map((p) => ({
                  key: String(p.season),
                  label: `${p.season}기`,
                  value: p.total,
                  detail: `${p.season}기${p.live ? "(진행 중)" : ""} · ${p.total.toLocaleString("ko-KR")}건`,
                }))}
              />
              <p className={styles.trendSummary}>{seasonSummary(applyStats.stats)}</p>
            </div>
          ) : (
            <p className="muted">
              {applyStats.reason === "not-configured"
                ? "아직 신청 사이트와 연결되지 않았어요. 배포 설정에 신청 사이트 주소(APPLY_STATS_API_BASE)를 넣으면 보여요."
                : "신청 사이트에서 숫자를 불러오지 못했어요. 잠시 후 새로 고쳐 주세요."}
            </p>
          )}
          <p className={styles.trendNote}>지난 기수 숫자를 고치려면 신청 사이트 운영진 화면 [기수별 추이] 탭에서 바꿔요.</p>
        </section>
      </div>
    </>
  );
}

/** YYYY-MM-DD를 n일 이동(서울 날짜 문자열끼리 계산, 표시용 Date 아님). */
function shiftDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days, 12)).toISOString().slice(0, 10);
}

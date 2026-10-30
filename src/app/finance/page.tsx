import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSiteData } from "@/lib/db";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "월별 회비 내역" };
export const dynamic = "force-dynamic";

export default async function Finance({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [data, params] = await Promise.all([getSiteData(), searchParams]);
  if (!data.financeOn) notFound();
  const reports = data.financeReports.filter((report) => report.published && /^\d{4}-(0[1-9]|1[0-2])$/.test(report.month)).sort((a, b) => b.month.localeCompare(a.month));
  const months = reports.map((report) => report.month);
  const month = months.includes(params.month || "") ? params.month! : months[0];
  const selected = reports.find((report) => report.month === month);
  return <main className="finance-page"><PageHeader eyebrow="OPEN LEDGER" title="월별 회비 내역" description="공개된 월별 정산 내용을 원문과 함께 확인할 수 있습니다."/><section className="container section compact">{selected ? <><form action="/finance" className="finance-month-picker"><label htmlFor="finance-month">공개 월</label><select id="finance-month" name="month" defaultValue={month}>{months.map((item) => <option key={item} value={item}>{item.replace("-", "년 ")}월</option>)}</select><button type="submit">보기</button></form><div className="finance-summary"><div><span>수입</span><strong>{selected.income.toLocaleString("ko-KR")}<small>원</small></strong></div><div><span>지출</span><strong>{selected.expense.toLocaleString("ko-KR")}<small>원</small></strong></div><div><span>잔액</span><strong>{selected.balance.toLocaleString("ko-KR")}<small>원</small></strong></div></div><article className="finance-report"><p className="eyebrow">TREASURER'S NOTE</p><h2>{month.replace("-", "년 ")}월 정산 안내</h2><div className="finance-report-text">{selected.report || "공개된 공지문이 없습니다."}</div></article><p className="finance-help">세부 내역은 운영진에게 문의해 주세요.</p></> : <EmptyState title="아직 공개된 회비 내역이 없어요" description="운영진이 월별 정산 내용을 공개하면 이곳에 표시됩니다."/>}</section></main>;
}

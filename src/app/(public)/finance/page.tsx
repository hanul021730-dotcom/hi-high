// SCR-P06 월별 회비 내역 (FN-P13): finance_on일 때만. 정산 프로그램이 만든 공지문을 그대로 보여준다.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/common";
import { formatMonth, formatWon, toParagraphs } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getLedger, getPublishedLedgerMonths } from "@/lib/repo/ledger";

export const metadata: Metadata = { title: "월별 회비 내역", description: "총무가 확인한 달의 회비 수입 · 지출을 공개해요." };

export default async function Finance({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [config, params, months] = await Promise.all([getSiteConfig(), searchParams, getPublishedLedgerMonths()]);
  if (!config.finance_on) notFound();
  const month = months.includes(params.month ?? "") ? params.month! : months[0];
  const entry = month ? await getLedger(month) : null;

  return (
    <main>
      <PageHeader eyebrow="OPEN LEDGER" title="월별 회비 내역" description="총무가 확인한 달만 공개돼요. 개인 이름이나 계좌는 적지 않아요." />
      <section className="container section compact">
        {!entry ? (
          <EmptyState title="아직 공개된 회비 내역이 없어요" description="총무가 월말 정산을 끝내면 여기서 볼 수 있어요." />
        ) : (
          <>
            <div className="filter-row">
              {months.map((m) => (
                <Link key={m} href={`/finance?month=${m}`} className={`chip ${m === month ? "active" : ""}`}>
                  {formatMonth(m)}
                </Link>
              ))}
            </div>
            <div className="stat-grid">
              <div className="stat-card mint">
                <span>수입</span>
                <strong className="money-stat">{formatWon(entry.income)}</strong>
              </div>
              <div className="stat-card peach">
                <span>지출</span>
                <strong className="money-stat">{formatWon(entry.expense)}</strong>
              </div>
              <div className="stat-card violet">
                <span>월말 잔액</span>
                <strong className="money-stat">{formatWon(entry.balance)}</strong>
              </div>
            </div>
            <article className="panel ledger-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">{formatMonth(entry.month)}</p>
                  <h2>정산 안내</h2>
                  {entry.author && <p>{entry.author}</p>}
                </div>
                <span>₩</span>
              </div>
              {toParagraphs(entry.reportText).map((p, i) => (
                <p key={i} className="report-paragraph">
                  {p}
                </p>
              ))}
            </article>
          </>
        )}
      </section>
    </main>
  );
}

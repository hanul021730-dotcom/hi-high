import type { Metadata } from "next";
import { getSiteData } from "@/lib/db";
import { EmptyState, LedgerTable, PageHeader } from "@/components/ui";
import { FinanceTrend } from "@/components/finance-trend";

export const metadata: Metadata = { title: "대시보드" };
export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const data = await getSiteData();
  const month = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }).slice(0, 7);
  const publicActivities = data.activities.filter((item) => item.published !== false);
  const publicLedger = data.ledger.filter((item) => item.public).sort((a, b) => b.date.localeCompare(a.date));
  const balance = publicLedger.reduce((sum, item) => sum + item.amount, 0);
  const monthlyActivities = publicActivities.filter((item) => item.date.startsWith(month)).length;
  const leaders = [...data.members].sort((a, b) => b.points - a.points).slice(0, 3);
  return <main><PageHeader eyebrow="DASHBOARD" title="함께 쌓아가는 기록" description="활동 현황과 공개 장부를 한눈에 확인하세요."/><section className="container section compact"><div className="stat-grid"><div className="stat-card violet"><span>이달의 활동</span><strong>{monthlyActivities}<small>건</small></strong><p>우리의 작은 실천</p></div><div className="stat-card peach"><span>전체 활동</span><strong>{publicActivities.length}<small>건</small></strong><p>차곡차곡 쌓인 순간</p></div><div className="stat-card mint"><span>공개 장부 잔액</span><strong className="money-stat">{balance.toLocaleString("ko-KR")}<small>원</small></strong><p>공개 항목 기준</p></div></div><div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">HIGHLIGHTS</p><h2>이달의 활동왕</h2></div></div>{leaders.length ? <ol className="leader-list">{leaders.map((m, i) => <li key={m.id}><span className="rank">{String(i + 1).padStart(2, "0")}</span><div><strong>{m.name}</strong><small>{m.department}</small></div><b>{m.points.toLocaleString()} pt</b></li>)}</ol> : <EmptyState title="활동왕을 기다리고 있어요" description="운영진이 활동 점수를 등록하면 표시됩니다."/>}</section><section className="panel"><div className="panel-heading"><div><p className="eyebrow">TEAM STATS</p><h2>부서별 활동</h2></div></div><div className="team-stats">{data.departments.map((d) => { const count = publicActivities.filter((a) => a.department === d.name).length; return <div key={d.id} className="team-stat"><span>{d.name}</span><div className="bar"><i style={{ width: `${Math.max(count ? 12 : 0, Math.min(100, count * 20))}%` }}/></div><b>{count}건</b></div>; })}</div></section></div>{data.financeOn && <FinanceTrend reports={data.financeReports}/>}<section className="panel ledger-panel" id="ledger"><div className="panel-heading"><div><p className="eyebrow">OPEN LEDGER</p><h2>투명한 장부</h2><p>운영진이 공개로 표시한 수입·지출만 표시합니다.</p></div></div>{publicLedger.length ? <LedgerTable entries={publicLedger}/> : <EmptyState title="공개된 장부 내역이 없어요" description="운영진이 공개 항목을 등록하면 여기서 볼 수 있어요."/>}</section></section></main>;
}

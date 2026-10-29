import Link from "next/link";
import Image from "next/image";
import type { Activity, LedgerEntry } from "@/lib/types";

export function PageHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <section className="page-heading container"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lead">{description}</p></section>;
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><div className="empty-icon"><Image src="/images/hihigh-hand-logo.png" alt="" width={28} height={28}/></div><h3>{title}</h3><p>{description}</p></div>;
}

export function ActivityCard({ activity }: { activity: Activity }) {
  return <article className="activity-card"><div className="activity-date"><strong>{activity.date ? new Date(`${activity.date}T00:00:00`).getDate() : "—"}</strong><span>{activity.date ? new Date(`${activity.date}T00:00:00`).toLocaleDateString("ko-KR", { month: "long" }) : "일정 미정"}</span></div><div className="activity-content"><div className="tag-row"><span className="tag">{activity.department || "하이하이"}</span><span className={activity.status === "open" ? "tag tag-green" : "tag tag-gray"}>{activity.status === "open" ? "신청 가능" : "마감"}</span></div><h3>{activity.title}</h3><p>{activity.description}</p><div className="activity-meta"><span>⌖ {activity.place || "장소 미정"}</span><span>◷ {activity.time || "시간 미정"}</span></div></div><Link className="round-arrow" href={`/apply?activity=${encodeURIComponent(activity.id)}`} aria-label={`${activity.title} 신청하기`}>↗</Link></article>;
}

export function Money({ amount }: { amount: number }) {
  return <>{amount.toLocaleString("ko-KR")}원</>;
}

export function LedgerTable({ entries }: { entries: LedgerEntry[] }) {
  return <div className="table-wrap"><table><thead><tr><th>날짜</th><th>구분</th><th>내용</th><th className="right">금액</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td>{entry.date}</td><td>{entry.category}</td><td>{entry.description}</td><td className={`right ${entry.amount < 0 ? "expense" : "income"}`}>{entry.amount > 0 ? "+" : ""}<Money amount={entry.amount} /></td></tr>)}</tbody></table></div>;
}

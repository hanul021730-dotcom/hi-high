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
  const href = activity.instagramUrl || `/activities/${encodeURIComponent(activity.id)}`;
  const cover = activity.thumbnailUrl || activity.images?.[0];
  return <Link className="archive-card" href={href} target={activity.instagramUrl ? "_blank" : undefined} rel={activity.instagramUrl ? "noopener noreferrer" : undefined} aria-label={`${activity.title} ${activity.instagramUrl ? "인스타그램 게시글 보기" : "활동 자세히 보기"}`}><div className="archive-cover">{cover ? <img src={cover} alt="" loading="lazy"/> : <span>HI-HIGH <small>OUR MOMENTS</small></span>}</div><div className="archive-card-body"><div className="archive-card-meta"><span className="tag">{activity.department || "하이하이"}</span><time dateTime={activity.date}>{activity.date || "일정 미정"}</time></div><h3>{activity.title}</h3><p>{activity.description || activity.review || "함께 만든 순간을 기록했습니다."}</p><span className="archive-card-link">{activity.instagramUrl ? "인스타그램에서 보기" : "활동 자세히 보기"} <span aria-hidden>→</span></span></div></Link>;
}

export function Money({ amount }: { amount: number }) {
  return <>{amount.toLocaleString("ko-KR")}원</>;
}

export function LedgerTable({ entries }: { entries: LedgerEntry[] }) {
  return <div className="table-wrap"><table><thead><tr><th>날짜</th><th>구분</th><th>내용</th><th className="right">금액</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td>{entry.date}</td><td>{entry.category}</td><td>{entry.description}</td><td className={`right ${entry.amount < 0 ? "expense" : "income"}`}>{entry.amount > 0 ? "+" : ""}<Money amount={entry.amount} /></td></tr>)}</tbody></table></div>;
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSiteData } from "@/lib/db";
import { ActivityCard } from "@/components/ui";
import { PhotoGallery } from "./photo-gallery";
import { ShareButton } from "./share-button";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const data = await getSiteData();
  const activity = data.activities.find((item) => item.id === id && item.published !== false);
  if (!activity) return { title: "활동을 찾을 수 없습니다", robots: { index: false } };
  const description = (activity.review || activity.description || `${activity.department} · ${activity.date}`).slice(0, 100);
  const cover = activity.thumbnailUrl || activity.images?.[0];
  return { title: activity.title, description, openGraph: { title: activity.title, description, type: "article", images: cover ? [{ url: cover }] : undefined, url: `/activities/${encodeURIComponent(id)}` } };
}

export default async function ActivityDetail({ params }: Props) {
  const { id } = await params;
  const data = await getSiteData();
  const activity = data.activities.find((item) => item.id === id && item.published !== false);
  if (!activity) notFound();
  const related = data.activities.filter((item) => item.id !== id && item.published !== false && item.department === activity.department).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const paragraphs = (activity.review || activity.description).split(/\n\s*\n/).filter(Boolean);
  return <main className="activity-detail-page"><div className="container activity-detail-top"><Link href="/activities">← 활동 목록</Link><ShareButton title={activity.title}/></div><article className="container activity-detail"><PhotoGallery images={activity.images?.length ? activity.images : activity.thumbnailUrl ? [activity.thumbnailUrl] : []} title={activity.title}/><div className="activity-detail-copy"><div className="activity-detail-meta"><span className="tag">{activity.department || "하이하이"}</span>{activity.type && <span>{activity.type}</span>}<time dateTime={activity.date}>{activity.date}</time></div><h1>{activity.title}</h1><div className="activity-detail-facts">{activity.place && <span>장소 {activity.place}</span>}{activity.participants ? <span>참여 {activity.participants}명</span> : null}{activity.author && <span>기록 {activity.author}</span>}</div>{activity.instagramUrl && <a className="activity-instagram-link" href={activity.instagramUrl} target="_blank" rel="noopener noreferrer">인스타그램 게시글 보기 →</a>}<div className="activity-story">{paragraphs.length ? paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p>활동 후기가 준비 중입니다.</p>}</div>{activity.author && <p className="activity-credit">© HI-HIGH · 사진 제공: {activity.author}</p>}</div></article>{related.length > 0 && <section className="container activity-related"><div className="discover-block-title"><div><p className="eyebrow">KEEP EXPLORING</p><h2>{activity.department}의 다른 활동</h2></div><Link href="/activities">목록으로 <span aria-hidden>→</span></Link></div><div className="archive-grid">{related.map((item) => <ActivityCard key={item.id} activity={item}/>)}</div></section>}</main>;
}

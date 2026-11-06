// SCR-P04 활동 상세 (FN-P10 본문 · 슬라이드 · 같은 부서 3건, FN-P11 공유 · 링크 미리보기)
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityCard } from "@/components/activity/activity-card";
import { PhotoSlider } from "@/components/activity/photo-slider";
import { ShareButton } from "@/components/activity/share-button";
import { DeptBadge } from "@/components/common";
import { publicEnv } from "@/lib/env";
import { formatKoreanDate, toParagraphs } from "@/lib/format";
import { getPublishedActivity, getRelatedActivities } from "@/lib/repo/activities";
import { getActivityPhotos, withCovers } from "@/lib/repo/images";
import { ACTIVITY_ID_RE } from "@/lib/schemas/activity";

type Params = { params: Promise<{ id: string }> };

/** og:description: 후기 앞 80자, 없으면 "{부서} · {날짜}" */
function summary(body: string, dept: string, date: string): string {
  const text = toParagraphs(body).join(" ").trim();
  return text ? (text.length > 80 ? `${text.slice(0, 80)}…` : text) : `${dept} · ${formatKoreanDate(date)}`;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  if (!ACTIVITY_ID_RE.test(id)) return {};
  const a = await getPublishedActivity(id);
  if (!a) return {};
  const photos = await getActivityPhotos(a.folderId);
  const cover = photos.find((p) => a.coverFileName && p.name === a.coverFileName) ?? photos[0];
  const description = summary(a.body, a.dept, a.date);
  return {
    title: a.title,
    description,
    openGraph: { type: "article", title: a.title, description, url: `/activities/${a.id}`, images: cover ? [`/api/img/${cover.id}?w=1200`] : undefined },
  };
}

export default async function ActivityDetail({ params }: Params) {
  const { id } = await params;
  if (!ACTIVITY_ID_RE.test(id)) notFound();
  const a = await getPublishedActivity(id);
  if (!a) notFound();
  const [photos, related] = await Promise.all([getActivityPhotos(a.folderId), getRelatedActivities(a.id, a.dept, 3).then(withCovers)]);
  const cover = photos.find((p) => a.coverFileName && p.name === a.coverFileName);
  const ordered = cover ? [cover, ...photos.filter((p) => p.id !== cover.id)] : photos;
  const paragraphs = toParagraphs(a.body);
  const shareUrl = `${publicEnv.siteUrl.replace(/\/$/, "")}/activities/${a.id}`;

  return (
    <main>
      <section className="page-heading container detail-heading">
        <div className="detail-topbar">
          <Link href="/activities" className="text-link">
            ← 활동
          </Link>
          <ShareButton url={shareUrl} title={a.title} />
        </div>
        <div className="tag-row">
          <DeptBadge dept={a.dept} />
          <span className="tag tag-gray">{a.type}</span>
        </div>
        <h1>{a.title}</h1>
        <p className="lead">
          {formatKoreanDate(a.date)}
          {a.participants != null ? ` · ${a.participants}명 참여` : ""} · {a.author}
        </p>
      </section>
      <section className="container section compact">
        {ordered.length > 0 ? <PhotoSlider photos={ordered.map((p, i) => ({ id: p.id, alt: `${a.title} 사진 ${i + 1}` }))} /> : <p className="muted">사진이 아직 없어요.</p>}
        {paragraphs.length > 0 && (
          <article className="activity-body">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </article>
        )}
        <p className="muted detail-credit">© HI-HIGH · 사진 제공: {a.author}</p>
      </section>
      {related.length > 0 && (
        <section className="container section compact detail-related" aria-labelledby="related-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">MORE</p>
              <h2 id="related-title">{a.dept}의 다른 활동</h2>
            </div>
          </div>
          <div className="archive-grid">
            {related.map((r) => (
              <ActivityCard key={r.id} activity={r} />
            ))}
          </div>
        </section>
      )}
      <section className="container section compact detail-footer">
        <Link href="/activities" className="button button-white">
          목록으로
        </Link>
      </section>
    </main>
  );
}

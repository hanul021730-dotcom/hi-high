// SCR-P04 활동 상세 (FN-P10 본문, FN-P11 사진). 사진 슬라이더(BL)는 후속 — 지금은 격자.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeptBadge } from "@/components/common";
import { formatKoreanDate, toParagraphs } from "@/lib/format";
import { getPublishedActivity } from "@/lib/repo/activities";
import { getActivityPhotos } from "@/lib/repo/images";
import { ACTIVITY_ID_RE } from "@/lib/schemas/activity";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  if (!ACTIVITY_ID_RE.test(id)) return {};
  const a = await getPublishedActivity(id);
  if (!a) return {};
  const photos = await getActivityPhotos(a.folderId);
  const cover = photos[0];
  return {
    title: a.title,
    description: `${a.dept} · ${formatKoreanDate(a.date)}`,
    openGraph: cover ? { images: [`/api/img/${cover.id}?w=1200`] } : undefined,
  };
}

export default async function ActivityDetail({ params }: Params) {
  const { id } = await params;
  if (!ACTIVITY_ID_RE.test(id)) notFound();
  const a = await getPublishedActivity(id);
  if (!a) notFound();
  const photos = await getActivityPhotos(a.folderId);
  const paragraphs = toParagraphs(a.body);

  return (
    <main>
      <section className="page-heading container">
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
        {photos.length > 0 ? (
          <div className="photo-grid">
            {photos.map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로
              <img key={p.id} src={`/api/img/${p.id}?w=1200`} alt={`${a.title} 사진 ${i + 1}`} loading={i === 0 ? "eager" : "lazy"} />
            ))}
          </div>
        ) : (
          <p className="muted">사진이 아직 없어요.</p>
        )}
        {paragraphs.length > 0 && (
          <article className="activity-body">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </article>
        )}
        <p>
          <Link href="/activities" className="text-link">
            ← 아카이브로
          </Link>
        </p>
      </section>
    </main>
  );
}

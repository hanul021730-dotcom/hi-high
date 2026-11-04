// SCR-P03 활동 아카이브 (FN-P09 필터, FN-P09a 캐러셀): 부서 · 연도는 URL 쿼리, 목록은 캐러셀 하나(격자 · 페이지 없음, 11/02 결정)
import type { Metadata } from "next";
import Link from "next/link";
import { ActivityCarousel, type CarouselItem } from "@/components/activity/activity-carousel";
import { EmptyState, PageHeader } from "@/components/common";
import { COPY } from "@/lib/copy";
import { getPublishedActivities } from "@/lib/repo/activities";
import { withCovers } from "@/lib/repo/images";
import { DEPTS, type Dept } from "@/lib/schemas/common";

export const metadata: Metadata = { title: "활동 아카이브" };

type Search = { dept?: string; year?: string };

function parseDept(v: string | undefined): Dept | undefined {
  return (DEPTS as readonly string[]).includes(v ?? "") ? (v as Dept) : undefined;
}

export default async function Activities({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const dept = parseDept(sp.dept);
  const year = /^\d{4}$/.test(sp.year ?? "") ? Number(sp.year) : undefined;
  const result = await getPublishedActivities({ dept, year });
  const items = await withCovers(result.items);
  const carouselItems: CarouselItem[] = items.map((a) => ({
    id: a.id,
    title: a.title,
    dept: a.dept,
    type: a.type,
    date: a.date,
    author: a.author,
    participants: a.participants,
    excerpt: a.excerpt,
    coverFileId: a.coverFileId,
    instagramUrl: a.instagramUrl,
  }));
  const filtered = Boolean(dept || year);
  const href = (patch: Partial<Search>) => {
    const q = new URLSearchParams();
    const next = { dept: dept ?? undefined, year: year ? String(year) : undefined, ...patch };
    if (next.dept) q.set("dept", next.dept);
    if (next.year) q.set("year", next.year);
    const s = q.toString();
    return `/activities${s ? `?${s}` : ""}`;
  };

  return (
    <main>
      <PageHeader eyebrow="ARCHIVE" title="함께 만든 순간들" description="부서별로 남긴 활동 사진이에요. 사진에 마우스를 올리면 이야기가, 누르면 인스타그램 게시물이 열려요." />
      <section className="container section compact">
        <div className="filter-row" aria-label="부서 · 연도 필터">
          <Link href={href({ dept: undefined })} className={`chip ${!dept ? "active" : ""}`}>
            전체
          </Link>
          {DEPTS.filter((d) => d !== "공통").map((d) => (
            <Link key={d} href={href({ dept: d })} className={`chip ${dept === d ? "active" : ""}`}>
              {d}
            </Link>
          ))}
          {result.years.length > 1 && (
            <span className="filter-years">
              <Link href={href({ year: undefined })} className={`chip ${!year ? "active" : ""}`}>
                모든 해
              </Link>
              {result.years.map((y) => (
                <Link key={y} href={href({ year: String(y) })} className={`chip ${year === y ? "active" : ""}`}>
                  {y}
                </Link>
              ))}
            </span>
          )}
        </div>
        {carouselItems.length ? (
          // 필터가 바뀌면 처음(1 / N)부터 다시 시작한다
          <ActivityCarousel key={`${dept ?? ""}|${year ?? ""}`} items={carouselItems} />
        ) : (
          <>
            <EmptyState title={filtered ? COPY.noMatchActivities : COPY.emptyActivities} description={filtered ? COPY.noMatchActivitiesHint : COPY.emptyActivitiesHint} />
            {filtered && (
              <p className="archive-reset">
                <Link href="/activities" className="button button-dark">
                  {COPY.resetFilter}
                </Link>
              </p>
            )}
          </>
        )}
      </section>
    </main>
  );
}

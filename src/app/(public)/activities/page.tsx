// SCR-P03 활동 아카이브 (FN-P09 격자 · 필터, FN-P09a 대표 사진 캐러셀): 부서 · 연도 필터는 URL searchParams(공유 가능), 12건/페이지.
// 캐러셀은 같은 필터의 최신 12건(3건 미만이면 숨김). 격자 카드는 상세로, 카드의 작은 인스타 링크는 게시물로.
import type { Metadata } from "next";
import Link from "next/link";
import { ActivityCard } from "@/components/activity/activity-card";
import { ActivityCarousel, type CarouselItem } from "@/components/activity/activity-carousel";
import { EmptyState, PageHeader } from "@/components/common";
import { COPY } from "@/lib/copy";
import { toParagraphs } from "@/lib/format";
import { getPublishedActivities, getPublishedActivity } from "@/lib/repo/activities";
import { withCovers } from "@/lib/repo/images";
import { DEPTS, type Dept } from "@/lib/schemas/common";

export const metadata: Metadata = { title: "활동 아카이브" };

type Search = { dept?: string; year?: string; page?: string };
const CAROUSEL_MAX = 12;
const CAROUSEL_MIN = 3;

function parseDept(v: string | undefined): Dept | undefined {
  return (DEPTS as readonly string[]).includes(v ?? "") ? (v as Dept) : undefined;
}

/** 후기 앞 120자 (문단 합쳐서) */
function excerpt(body: string): string {
  const text = toParagraphs(body).join(" ").trim();
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

export default async function Activities({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const dept = parseDept(sp.dept);
  const year = /^\d{4}$/.test(sp.year ?? "") ? Number(sp.year) : undefined;
  const page = /^\d+$/.test(sp.page ?? "") ? Number(sp.page) : 1;
  const result = await getPublishedActivities({ dept, year, page });
  const items = await withCovers(result.items);

  // 캐러셀: 같은 필터의 최신 12건 (1페이지 기준). 후기 요약은 상세 데이터에서.
  const first = page === 1 ? result : await getPublishedActivities({ dept, year, page: 1 });
  const carouselBase = await withCovers(first.items.slice(0, CAROUSEL_MAX));
  const carousel: CarouselItem[] =
    carouselBase.length >= CAROUSEL_MIN
      ? await Promise.all(
          carouselBase.map(async (a) => {
            const detail = await getPublishedActivity(a.id);
            return { id: a.id, title: a.title, dept: a.dept, type: a.type, date: a.date, author: a.author, participants: detail?.participants ?? null, bodyExcerpt: excerpt(detail?.body ?? ""), coverFileId: a.coverFileId, instagramUrl: a.instagramUrl };
          }),
        )
      : [];

  const href = (patch: Partial<Search>) => {
    const q = new URLSearchParams();
    const next = { dept: sp.dept, year: sp.year, ...patch };
    if (next.dept) q.set("dept", next.dept);
    if (next.year) q.set("year", next.year);
    if (patch.page && patch.page !== "1") q.set("page", patch.page);
    const s = q.toString();
    return `/activities${s ? `?${s}` : ""}`;
  };

  return (
    <main>
      <PageHeader eyebrow="ARCHIVE" title="함께 만든 순간들" description="부서별로 남긴 활동 사진과 후기예요." />
      <section className="container section compact">
        <div className="filter-row" aria-label="부서 · 연도 필터">
          <Link href={href({ dept: undefined, page: "1" })} className={`chip ${!dept ? "active" : ""}`}>
            전체
          </Link>
          {DEPTS.filter((d) => d !== "공통").map((d) => (
            <Link key={d} href={href({ dept: d, page: "1" })} className={`chip ${dept === d ? "active" : ""}`}>
              {d}
            </Link>
          ))}
          {result.years.length > 1 && (
            <span className="filter-years">
              <Link href={href({ year: undefined, page: "1" })} className={`chip ${!year ? "active" : ""}`}>
                모든 해
              </Link>
              {result.years.map((y) => (
                <Link key={y} href={href({ year: String(y), page: "1" })} className={`chip ${year === y ? "active" : ""}`}>
                  {y}
                </Link>
              ))}
            </span>
          )}
        </div>

        {carousel.length > 0 && (
          <section className="carousel-section" aria-labelledby="carousel-title">
            <h2 id="carousel-title" className="visually-hidden">
              대표 사진 캐러셀
            </h2>
            <ActivityCarousel key={`${dept ?? "all"}-${year ?? "all"}`} items={carousel} />
          </section>
        )}

        {items.length ? (
          <>
            <div className="section-head archive-head">
              <div>
                <p className="eyebrow">ALL</p>
                <h2>모든 활동</h2>
              </div>
              <p className="muted">{result.total}건</p>
            </div>
            <div className="archive-grid">
              {items.map((a, i) => (
                <ActivityCard key={a.id} activity={a} priority={i < 2} />
              ))}
            </div>
            {result.pageCount > 1 && (
              <nav className="pager" aria-label="페이지">
                {result.page > 1 && <Link href={href({ page: String(result.page - 1) })}>← 이전</Link>}
                <span>
                  {result.page} / {result.pageCount}
                </span>
                {result.page < result.pageCount && <Link href={href({ page: String(result.page + 1) })}>다음 →</Link>}
              </nav>
            )}
          </>
        ) : (
          <>
            <EmptyState title={dept || year ? "조건에 맞는 활동이 없어요" : COPY.emptyActivities} description={dept || year ? "다른 부서나 해를 골라 보세요." : COPY.emptyActivitiesHint} />
            {(dept || year) && (
              <p className="archive-reset">
                <Link href="/activities" className="button button-white">
                  필터 초기화
                </Link>
              </p>
            )}
          </>
        )}
      </section>
    </main>
  );
}

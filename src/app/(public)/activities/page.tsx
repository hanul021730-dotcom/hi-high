// SCR-P03 활동 아카이브 (FN-P09): 부서 · 연도 필터는 URL searchParams, 12건/페이지. 카드는 갤러리 카드(FN-P18 펼침 · 인스타 연결)와 같다.
import type { Metadata } from "next";
import Link from "next/link";
import { toGalleryCardData } from "@/components/activity/gallery-data";
import { GalleryGrid } from "@/components/activity/gallery-grid";
import { EmptyState, PageHeader } from "@/components/common";
import { COPY } from "@/lib/copy";
import { getPublishedActivities } from "@/lib/repo/activities";
import { attachGalleryPhotos } from "@/lib/repo/gallery";
import { DEPTS, type Dept } from "@/lib/schemas/common";

export const metadata: Metadata = { title: "활동 아카이브" };

type Search = { dept?: string; year?: string; page?: string };

function parseDept(v: string | undefined): Dept | undefined {
  return (DEPTS as readonly string[]).includes(v ?? "") ? (v as Dept) : undefined;
}

export default async function Activities({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const dept = parseDept(sp.dept);
  const year = /^\d{4}$/.test(sp.year ?? "") ? Number(sp.year) : undefined;
  const page = /^\d+$/.test(sp.page ?? "") ? Number(sp.page) : 1;
  const result = await getPublishedActivities({ dept, year, page });
  const items = (await attachGalleryPhotos(result.items)).map(toGalleryCardData);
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
        <div className="filter-row" aria-label="부서 필터">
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
        {items.length ? (
          <>
            <p className="muted">{result.total}건</p>
            <GalleryGrid items={items} />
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
          <EmptyState title={COPY.emptyActivities} description={COPY.emptyActivitiesHint} />
        )}
      </section>
    </main>
  );
}

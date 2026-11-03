// SCR-P03 활동 가로 아카이브 시안 (FN-P09 · P10): 휠 탐색 + 같은 화면에서 열리는 상세.
import type { Metadata } from "next";
import Link from "next/link";
import {
  ActivityExplorer,
  type ExplorerItem,
} from "@/components/activity/activity-explorer";
import { EmptyState } from "@/components/common";
import { COPY } from "@/lib/copy";
import { isSheetsConfigured } from "@/lib/env";
import { activityPreview } from "@/lib/activity-preview";
import {
  getPublishedActivities,
  getPublishedActivity,
} from "@/lib/repo/activities";
import { getActivityPhotos } from "@/lib/repo/images";
import { DEPTS, type Dept } from "@/lib/schemas/common";
import styles from "./archive.module.css";
import "./archive-transitions.css";

export const metadata: Metadata = { title: "활동 아카이브" };
type Search = { dept?: string; year?: string; page?: string };

export default async function Activities({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const sp = await searchParams;
  const dept = (DEPTS as readonly string[]).includes(sp.dept ?? "")
    ? (sp.dept as Dept)
    : undefined;
  const year = /^\d{4}$/.test(sp.year ?? "") ? Number(sp.year) : undefined;
  const page = /^\d+$/.test(sp.page ?? "") ? Number(sp.page) : 1;
  const preview = !isSheetsConfigured();
  const result = await getPublishedActivities({ dept, year, page });
  const items: ExplorerItem[] = preview
    ? activityPreview.filter(
        (a) =>
          (!dept || a.dept === dept) &&
          (!year || a.date.startsWith(String(year))),
      )
    : await Promise.all(
        result.items.map(async (a) => {
          const [detail, photos] = await Promise.all([
            getPublishedActivity(a.id),
            getActivityPhotos(a.folderId),
          ]);
          const cover = photos.find((p) => p.name === a.coverFileName);
          const ordered = cover
            ? [cover, ...photos.filter((p) => p.id !== cover.id)]
            : photos;
          return {
            ...a,
            participants: detail?.participants ?? null,
            body: detail?.body ?? "",
            photos: ordered.map((p, i) => ({
              src: `/api/img/${p.id}?w=1600`,
              alt: `${a.title} 사진 ${i + 1}`,
            })),
          };
        }),
      );
  const href = (patch: Partial<Search>) => {
    const q = new URLSearchParams();
    const next = { dept: sp.dept, year: sp.year, ...patch };
    if (next.dept) q.set("dept", next.dept);
    if (next.year) q.set("year", next.year);
    if (patch.page && patch.page !== "1") q.set("page", patch.page);
    return `/activities${q.size ? `?${q}` : ""}`;
  };

  return (
    <main className={styles.archive}>
      <header className={styles.header}>
        <div>
          <p className="eyebrow">THE HI-HIGH ARCHIVE</p>
          <h1>
            함께 만든
            <br />
            <span>순간들.</span>
            <sup>
              {String(preview ? items.length : result.total).padStart(2, "0")}
            </sup>
          </h1>
        </div>
        <div className={styles.intro}>
          <p>
            좋은 사람들과, 좋은 일을.
            <br />
            우리가 함께 채워온 이야기를 펼쳐보세요.
          </p>
          <span>사진을 누르면 이야기가 열려요</span>
        </div>
      </header>
      <section aria-label="활동 아카이브">
        <div className={styles.filterBar}>
          <div className="filter-row" aria-label="부서 필터">
            <Link
              href={href({ dept: undefined, page: "1" })}
              className={`chip ${!dept ? "active" : ""}`}
            >
              전체
            </Link>
            {DEPTS.filter((d) => d !== "공통").map((d) => (
              <Link
                key={d}
                href={href({ dept: d, page: "1" })}
                className={`chip ${dept === d ? "active" : ""}`}
              >
                {d}
              </Link>
            ))}
          </div>
          {result.years.length > 1 && (
            <div className="filter-row" aria-label="연도 필터">
              <Link
                href={href({ year: undefined, page: "1" })}
                className={`chip ${!year ? "active" : ""}`}
              >
                모든 해
              </Link>
              {result.years.map((y) => (
                <Link
                  key={y}
                  href={href({ year: String(y), page: "1" })}
                  className={`chip ${year === y ? "active" : ""}`}
                >
                  {y}
                </Link>
              ))}
            </div>
          )}
          <span className={styles.index}>
            OUR MOMENTS /{" "}
            {String(preview ? items.length : result.total).padStart(2, "0")}
          </span>
        </div>
        {preview && (
          <p className={styles.preview}>
            디자인 시범 화면 · 기존 공개 활동 사진으로 구성했어요.
          </p>
        )}
        {items.length ? (
          <ActivityExplorer
            key={`${dept ?? "all"}-${year ?? "all"}-${result.page}`}
            items={items}
          />
        ) : (
          <div className="container section">
            <EmptyState
              title={
                dept || year
                  ? "조건에 맞는 활동이 없어요"
                  : COPY.emptyActivities
              }
              description="다른 부서나 해를 골라 보세요."
            />
          </div>
        )}
        {!preview && result.pageCount > 1 && (
          <nav className="pager" aria-label="페이지">
            {result.page > 1 && (
              <Link href={href({ page: String(result.page - 1) })}>← 이전</Link>
            )}
            <span>
              {result.page} / {result.pageCount}
            </span>
            {result.page < result.pageCount && (
              <Link href={href({ page: String(result.page + 1) })}>다음 →</Link>
            )}
          </nav>
        )}
      </section>
    </main>
  );
}

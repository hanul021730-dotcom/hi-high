// SCR-P03 활동 가로 아카이브 시안 (FN-P09 · P10): 한 화면 고정 갤러리 + 같은 화면에서 열리는 상세.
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
import { getSiteConfig } from "@/lib/repo/config";
import { DEPTS, type Dept } from "@/lib/schemas/common";
import styles from "./archive.module.css";
import "./archive-transitions.css";
import "./archive-layout.css";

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
  const [result, config] = await Promise.all([
    getPublishedActivities({ dept, year, page }),
    getSiteConfig(),
  ]);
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

  const count = String(preview ? items.length : result.total).padStart(2, "0");
  const deptLinks: { label: string; value?: Dept }[] = [
    { label: "전체" },
    ...DEPTS.filter((d) => d !== "공통").map((d) => ({ label: d, value: d })),
  ];

  return (
    <main className={`${styles.archive} activity-stage`}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <p className={styles.eyebrow}>HI-HIGH ARCHIVE</p>
          <h1>
            함께 만든 순간들<sup>{count}</sup>
          </h1>
          <p className={styles.intro}>
            좋은 사람들과, 좋은 일을. 사진을 누르면 이야기가 열려요.
          </p>
        </div>
        <nav className={styles.side} aria-label="활동 분류">
          <ul aria-label="부서 필터">
            {deptLinks.map(({ label, value }) => (
              <li key={label}>
                <Link
                  href={href({ dept: value, page: "1" })}
                  aria-current={dept === value ? "page" : undefined}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          {result.years.length > 1 && (
            <ul aria-label="연도 필터" className={styles.years}>
              <li>
                <Link
                  href={href({ year: undefined, page: "1" })}
                  aria-current={!year ? "page" : undefined}
                >
                  모든 해
                </Link>
              </li>
              {result.years.map((y) => (
                <li key={y}>
                  <Link
                    href={href({ year: String(y), page: "1" })}
                    aria-current={year === y ? "page" : undefined}
                  >
                    {y}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {config.instagram_url && (
            <a
              className={styles.instagram}
              href={config.instagram_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram <span aria-hidden="true">↗</span>
            </a>
          )}
        </nav>
      </header>
      <section className={styles.gallery} aria-label="활동 아카이브">
        {preview && (
          <p className={styles.preview}>
            디자인 시범 화면 · 기존 공개 활동 사진과 임시 글로 구성했어요.
          </p>
        )}
        {items.length ? (
          <ActivityExplorer
            key={`${dept ?? "all"}-${year ?? "all"}-${result.page}`}
            items={items}
            clubInstagram={config.instagram_url || undefined}
          />
        ) : (
          <div className={styles.empty}>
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
          <nav className={`pager ${styles.pager}`} aria-label="페이지">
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

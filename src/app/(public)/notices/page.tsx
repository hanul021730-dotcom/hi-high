// SCR-P11 공지사항 목록 (FN-P20): 시트 Notices 탭의 글을 고정 먼저 · 최신순으로. 설정 notices_on이 꺼져 있으면 한 줄 안내만.
// D-08(2026-11-16): 고정 글은 옅은 회색 바탕으로 구분한다.
// 정적 페이지(config · notices 태그). 글은 운영진 화면(SCR-A10)에서 쓴다.
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/common";
import { COPY } from "@/lib/copy";
import { formatDotDate, toExcerpt } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getPublicNotices } from "@/lib/repo/notices";

export const metadata: Metadata = { title: "공지사항", description: "하이하이의 새 소식" };

export default async function NoticesPage() {
  const config = await getSiteConfig();
  if (!config.notices_on) {
    return (
      <main>
        <PageHeader eyebrow="Notice" title="공지사항" description={COPY.noticesOff} />
      </main>
    );
  }
  const notices = await getPublicNotices();

  return (
    <main>
      {/* D-08(2026-11-16): 제목 아래 설명 한 줄은 뺐다 */}
      <PageHeader eyebrow="Notice" title="공지사항" />
      <section className="container section compact">
        {notices.length === 0 ? (
          <EmptyState title={COPY.emptyNotices} description={COPY.emptyNoticesHint} />
        ) : (
          <ul className="notice-list">
            {notices.map((n) => (
              <li key={n.id}>
                <Link href={`/notices/${n.id}`} className="notice-row" data-pinned={n.pinned || undefined}>
                  <span className="notice-row-head">
                    {n.pinned && <span className="tag tag-green">고정</span>}
                    <strong>{n.title}</strong>
                  </span>
                  <span className="notice-row-excerpt">{toExcerpt(n.body, 80)}</span>
                  {n.date && <time dateTime={n.date}>{formatDotDate(n.date)}</time>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

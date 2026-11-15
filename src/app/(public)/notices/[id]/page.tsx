// SCR-P11 공지사항 상세 (FN-P20): 제목 · 작성일 · 본문(문단, 링크는 https · 사이트 경로만). 내린 글 · 꺼진 게시판은 404.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common";
import { LinkedText } from "@/components/common/linked-text";
import { formatKoreanDate, toExcerpt } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getPublicNotice } from "@/lib/repo/notices";
import { NOTICE_ID_RE } from "@/lib/schemas/notice";

type Params = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!NOTICE_ID_RE.test(id)) return null;
  const config = await getSiteConfig();
  if (!config.notices_on) return null;
  return getPublicNotice(id);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const n = await load(id);
  if (!n) return {};
  const description = toExcerpt(n.body, 80);
  return { title: n.title, description, openGraph: { type: "article", title: n.title, description, url: `/notices/${n.id}` } };
}

export default async function NoticeDetail({ params }: Params) {
  const { id } = await params;
  const n = await load(id);
  if (!n) notFound();

  return (
    <main>
      {/* 목록과 같은 초록 띠: 영문 자리에 날짜 대신 'Notice', 제목 아래 날짜 */}
      <PageHeader eyebrow="Notice" title={n.title} description={n.date ? formatKoreanDate(n.date) : undefined} />
      <section className="container section compact notice-detail">
        {n.pinned && (
          <div className="tag-row">
            <span className="tag tag-green">고정</span>
          </div>
        )}
        <LinkedText text={n.body} className="activity-body notice-body" />
      </section>
      <section className="container section compact notice-detail notice-detail-foot">
        <Link href="/notices" className="button button-line">
          목록으로
        </Link>
      </section>
    </main>
  );
}

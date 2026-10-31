// SCR-P07 모집 · 지원 (FN-P15): 안내문 · 지원서 양식 다운로드 · 구글폼(파일 업로드)으로 제출. recruit_on이 아니면 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common";
import { toParagraphs } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";

export const metadata: Metadata = { title: "모집 · 지원" };

export default async function Recruit() {
  const config = await getSiteConfig();
  if (!config.recruit_on) notFound();
  const paragraphs = toParagraphs(config.recruit_text);
  return (
    <main>
      <PageHeader eyebrow="RECRUIT" title={`${config.recruit_term ? `${config.recruit_term}기 ` : ""}신입 부원 모집`} description={config.recruit_period ? `모집 기간: ${config.recruit_period}` : undefined} />
      <section className="container section compact recruit">
        <article className="panel">
          {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p>모집 안내를 준비 중이에요.</p>}
        </article>
        <div className="recruit-actions">
          {config.recruit_file_url && (
            <a className="button button-dark" href={config.recruit_file_url} target="_blank" rel="noopener noreferrer">
              지원서 양식 내려받기 ↓
            </a>
          )}
          {config.recruit_form_url && (
            <a className="button button-white recruit-submit" href={config.recruit_form_url} target="_blank" rel="noopener noreferrer">
              작성한 지원서 제출하기 ↗
            </a>
          )}
        </div>
        <p className="muted">제출은 구글 폼에서 받아요(파일 업로드를 위해 구글 로그인이 필요해요). 지원서는 모집이 끝나면 30일 안에 삭제합니다.</p>
      </section>
    </main>
  );
}

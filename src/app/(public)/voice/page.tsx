// SCR-P08 한마디 · 대나무숲 (FN-P16 제출, FN-P17 공개 벽). voice_on이 아니면 한 줄 안내만.
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/common";
import { VoiceKindChip } from "@/components/voice/kind-chip";
import { VoiceForm } from "@/components/voice/voice-form";
import { COPY } from "@/lib/copy";
import { formatShortDate } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getPublicVoicePage } from "@/lib/repo/voices";
import { VOICE_KINDS, type VoiceKind } from "@/lib/schemas/voice";
import { submitVoiceFormAction } from "./actions";

export const metadata: Metadata = { title: "한마디", description: "이름 없이 남기는 하이하이의 한마디" };

export default async function VoicePage({ searchParams }: { searchParams: Promise<{ kind?: string; page?: string }> }) {
  const [config, sp] = await Promise.all([getSiteConfig(), searchParams]);
  if (!config.voice_on) {
    return (
      <main>
        <PageHeader eyebrow="VOICE" title="한마디" description={COPY.voiceOff} />
      </main>
    );
  }
  const kind = (VOICE_KINDS as readonly string[]).includes(sp.kind ?? "") ? (sp.kind as VoiceKind) : undefined;
  const page = /^\d+$/.test(sp.page ?? "") ? Number(sp.page) : 1;
  const wall = await getPublicVoicePage({ kind, page });
  const href = (next: { kind?: string; page?: number }) => {
    const q = new URLSearchParams();
    if (next.kind) q.set("kind", next.kind);
    if (next.page && next.page > 1) q.set("page", String(next.page));
    const s = q.toString();
    return `/voice${s ? `?${s}` : ""}#voice-wall`;
  };

  return (
    <main>
      <PageHeader eyebrow="VOICE" title="한마디" description="이름은 받지 않아요. 편하게 남겨 주세요." />
      <section className="container section compact voice-page">
        <VoiceForm kinds={VOICE_KINDS} action={submitVoiceFormAction} />

        <section id="voice-wall" className="voice-wall" aria-labelledby="voice-wall-title">
          <div className="voice-wall-head">
            <div>
              <p className="eyebrow">EVERYONE</p>
              <h2 id="voice-wall-title">모두의 한마디</h2>
            </div>
            <div className="filter-row" aria-label="종류 필터">
              <Link href={href({})} className={`chip ${!kind ? "active" : ""}`}>
                전체
              </Link>
              {VOICE_KINDS.map((k) => (
                <Link key={k} href={href({ kind: k })} className={`chip ${kind === k ? "active" : ""}`}>
                  {k}
                </Link>
              ))}
            </div>
          </div>
          {wall.items.length === 0 ? (
            <EmptyState title={COPY.emptyVoices} description={COPY.emptyVoicesHint} />
          ) : (
            <div className="voice-grid">
              {wall.items.map((v) => (
                <article key={v.id} className="voice-card">
                  <div className="voice-card-meta">
                    <VoiceKindChip kind={v.kind} />
                    <time dateTime={v.createdAt.slice(0, 10)}>{formatShortDate(v.createdAt.slice(0, 10))}</time>
                  </div>
                  <p>{v.body}</p>
                </article>
              ))}
            </div>
          )}
          {wall.hasMore && (
            <Link className="button button-white voice-more" href={href({ kind, page: wall.page + 1 })}>
              더 보기 ({wall.items.length}/{wall.total})
            </Link>
          )}
        </section>
      </section>
    </main>
  );
}

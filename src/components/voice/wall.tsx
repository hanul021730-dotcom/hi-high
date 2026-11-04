"use client";
// SCR-P08-1 공개 벽 (FN-P17): 종류 필터 · [더 보기]는 브라우저에서만 처리해 페이지를 정적으로 유지한다.
import { useState } from "react";
import { EmptyState } from "@/components/common";
import { VoiceKindChip } from "@/components/voice/kind-chip";
import { COPY } from "@/lib/copy";
import { isLongVoiceBody, type VoiceKind } from "@/lib/schemas/voice";

export type WallItem = { id: string; kind: VoiceKind; date: string; dateLabel: string; body: string };

const PAGE = 50;

function VoiceCard({ item }: { item: WallItem }) {
  const [open, setOpen] = useState(false);
  const long = isLongVoiceBody(item.body);
  return (
    <article className="voice-card">
      <div className="voice-card-meta">
        <VoiceKindChip kind={item.kind} />
        <time dateTime={item.date}>{item.dateLabel}</time>
      </div>
      <p className={long && !open ? "is-clamped" : undefined}>{item.body}</p>
      {long && (
        <button type="button" className="voice-readmore" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "접기" : "더 읽기"}
        </button>
      )}
    </article>
  );
}

export function VoiceWall({ items, kinds }: { items: WallItem[]; kinds: readonly VoiceKind[] }) {
  const [kind, setKind] = useState<VoiceKind | null>(null);
  const [shown, setShown] = useState(PAGE);
  const filtered = kind ? items.filter((v) => v.kind === kind) : items;
  const visible = filtered.slice(0, shown);
  const pick = (next: VoiceKind | null) => {
    setKind(next);
    setShown(PAGE);
  };

  return (
    <section id="voice-wall" className="voice-wall" aria-label="모두의 한마디">
      <div className="voice-wall-head">
        <div className="filter-row" role="group" aria-label="종류 필터">
          <button type="button" className={`chip ${kind === null ? "active" : ""}`} aria-pressed={kind === null} onClick={() => pick(null)}>
            전체
          </button>
          {kinds.map((k) => (
            <button key={k} type="button" className={`chip ${kind === k ? "active" : ""}`} aria-pressed={kind === k} onClick={() => pick(k)}>
              {k}
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 ? (
        <EmptyState title={COPY.emptyVoices} description={kind ? `${kind} 한마디는 아직 없어요.` : COPY.emptyVoicesHint} />
      ) : (
        <div className="voice-grid">
          {visible.map((v) => (
            <VoiceCard key={v.id} item={v} />
          ))}
        </div>
      )}
      {visible.length < filtered.length && (
        <button type="button" className="button button-white voice-more" onClick={() => setShown((n) => n + PAGE)}>
          더 보기 ({visible.length}/{filtered.length})
        </button>
      )}
    </section>
  );
}

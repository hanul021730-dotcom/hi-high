"use client";
// SCR-P08 ② 공개 벽 (FN-P17): 분류 필터(전체 / 자유글 / 건의사항) · [더 보기]는 브라우저에서만 처리해 페이지를 정적으로 유지한다.
// 저장된 종류(5가지)는 그대로 두고 묶어서 보여 준다(voiceGroup).
import { useState } from "react";
import { EmptyState } from "@/components/common";
import { COPY } from "@/lib/copy";
import { VOICE_GROUPS, voiceGroup, type VoiceGroup, type VoiceKind } from "@/lib/schemas/voice";

export type WallItem = { id: string; kind: VoiceKind; date: string; dateLabel: string; body: string };

const PAGE = 50;

export function VoiceWall({ items }: { items: WallItem[] }) {
  const [kind, setKind] = useState<VoiceGroup | null>(null);
  const [shown, setShown] = useState(PAGE);
  const filtered = kind ? items.filter((v) => voiceGroup(v.kind) === kind) : items;
  const visible = filtered.slice(0, shown);
  const pick = (next: VoiceGroup | null) => {
    setKind(next);
    setShown(PAGE);
  };

  return (
    <section id="voice-wall" className="voice-wall" aria-labelledby="voice-wall-title">
      <div className="voice-wall-head">
        <div>
          <p className="eyebrow">EVERYONE</p>
          <h2 id="voice-wall-title">모두의 한마디</h2>
        </div>
        <div className="filter-row" role="group" aria-label="분류 필터">
          <button type="button" className={`chip ${kind === null ? "active" : ""}`} aria-pressed={kind === null} onClick={() => pick(null)}>
            전체
          </button>
          {VOICE_GROUPS.map((k) => (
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
            <article key={v.id} className="voice-card">
              <div className="voice-card-meta">
                <span className={`voice-kind ${voiceGroup(v.kind) === "건의사항" ? "suggest" : "chat"}`}>{voiceGroup(v.kind)}</span>
                <time dateTime={v.date}>{v.dateLabel}</time>
              </div>
              <p>{v.body}</p>
            </article>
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

// SCR-P05 로드맵 요약 '하이하이의 1년' (FN-P12a): 1 · 2학기 주요 흐름을 평면 타임라인으로(휴대폰은 세로).
// 뒤의 입체 연결망과 같은 바탕 · 색 · 점 모양: 주요 행사 = 짙은 초록 점(위 시기, 아래 행사명), 봉사 · 버킷 = 작은 점(실제 날짜).
// 한 달 봉사 · 버킷이 많으면 그 달을 한 묶음으로 보여 주고, 누르면 그 달 기록이 펼쳐진다. 입장 모션이 끝나도 전체가 그대로 남는다.
"use client";

import { forwardRef, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatRoadmapRange } from "@/lib/schemas/roadmap";
import type { FlowActivity, Semester } from "@/lib/semester";
import styles from "./year-summary.module.css";

type Props = { semesters: Semester[]; onEnter: () => void; entering: boolean; enterRef?: (el: HTMLButtonElement | null) => void };

const HALF_LABEL = { 1: "1학기", 2: "2학기" } as const;
const GROUP = 3; // 한 달에 이보다 많으면 점 하나로 묶는다
/** 축 위 위치(0 ~ 1): 학기 첫 달 시작 ~ 끝 달 끝 */
const frac = (s: Semester, at: number) => (at - s.months[0]!) / (s.months.length || 1);
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

type Group = { key: string; month: number; items: FlowActivity[] };
function groups(s: Semester): Group[] {
  return s.months.map((m) => ({ key: `${s.half}-${m}`, month: m, items: s.activities.filter((a) => a.month === m) })).filter((g) => g.items.length > 0);
}

function Details({ s, g, onClose }: { s: Semester; g: Group; onClose: () => void }) {
  return (
    <div className={styles.details} id={`detail-${g.key}`} role="region" aria-label={`${s.year}년 ${g.month}월 봉사 · 버킷 활동`}>
      <div className={styles.detailsHead}>
        <p>
          <b>
            {g.month}월 봉사 · 버킷 활동 {g.items.length}개
          </b>
          <span>
            {s.term}기 · {s.year} 지난 기록
          </span>
        </p>
        <button type="button" onClick={onClose}>
          접기
        </button>
      </div>
      <ul>
        {g.items.map((a) => (
          <li key={a.id}>
            <span className={styles.dDate}>{formatRoadmapRange(a.start, null)}</span>
            <span className={styles.dTitle}>{a.title}</span>
            <span className={styles.dKind} data-kind={a.kind}>
              {a.kind}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const YearSummary = forwardRef<HTMLElement, Props>(function YearSummary({ semesters, onEnter, entering, enterRef }, ref) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rows = useMemo(() => semesters.map((s) => ({ s, groups: groups(s) })), [semesters]);
  const rowEls = useRef(new Map<number, HTMLElement>());

  // 가까운 행사 이름이 겹치면 옆으로 조금씩 비킨다(점은 제자리, 글자 크기는 그대로)
  useLayoutEffect(() => {
    const fit = () => {
      for (const el of rowEls.current.values()) {
        const box = el.getBoundingClientRect();
        const evs = [...el.querySelectorAll<HTMLElement>("[data-ev]")];
        let right = -Infinity;
        const placed = evs.map((ev) => {
          const w = Math.max(...[...ev.querySelectorAll<HTMLElement>("[data-text]")].map((t) => t.offsetWidth));
          const x = (Number(ev.dataset.x) / 100) * box.width;
          const left = Math.max(x - w / 2, right + 14);
          right = left + w;
          return { ev, w, x, left };
        });
        // 오른쪽 끝을 넘으면 뒤에서부터 당긴다
        let limit = box.width + 24;
        for (let k = placed.length - 1; k >= 0; k--) {
          const p = placed[k]!;
          if (p.left + p.w > limit) p.left = limit - p.w;
          limit = p.left - 14;
        }
        for (const p of placed) p.ev.style.setProperty("--dx", `${(p.left + p.w / 2 - p.x).toFixed(1)}px`);
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [rows]);

  const toggle = (key: string) => setOpenKey((k) => (k === key ? null : key));

  return (
    <section ref={ref} className={styles.summary} aria-labelledby="year-title" data-entering={entering || undefined}>
      <header className={styles.head}>
        <h1 id="year-title" className={styles.title}>
          하이하이의 1년
        </h1>
        <p className={styles.lead}>학기마다 이렇게 흘러가요. 지난 기수의 실제 기록이에요.</p>
        <p className={styles.legend} aria-hidden>
          <span className={styles.legendMajor}>주요 행사</span>
          <span className={styles.legendMinor}>봉사 · 버킷 활동</span>
          <span className={styles.legendHint}>작은 점을 누르면 그 달 기록이 펼쳐져요</span>
        </p>
      </header>

      {/* 데스크톱: 위 1학기 · 아래 2학기 */}
      <ol className={styles.rows}>
        {rows.map(({ s, groups: gs }, r) => {
          const open = gs.find((g) => g.key === openKey);
          return (
            <li key={s.half} className={styles.row} style={{ "--r": r } as React.CSSProperties}>
              <div className={styles.side}>
                <h2 className={styles.half}>{HALF_LABEL[s.half]}</h2>
                <p className={styles.basis}>
                  {s.term}기 · {s.year}
                  <br />
                  지난 기록
                </p>
              </div>
              <div
                className={styles.track}
                ref={(el) => {
                  if (el) rowEls.current.set(r, el);
                  else rowEls.current.delete(r);
                }}
              >
                <span className={styles.line} aria-hidden />
                {/* 봉사 · 버킷: 실제 날짜의 작은 점(많은 달은 한 묶음) */}
                {gs.map((g) => {
                  const a = frac(s, g.month);
                  const b = frac(s, g.month + 1);
                  const many = g.items.length > GROUP;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      className={styles.minor}
                      style={{ "--a": pct(a), "--w": pct(b - a) } as React.CSSProperties}
                      aria-expanded={openKey === g.key}
                      aria-controls={`detail-${g.key}`}
                      aria-label={`${g.month}월 봉사 · 버킷 활동 ${g.items.length}개 펼치기`}
                      onClick={() => toggle(g.key)}
                    >
                      {many ? (
                        <span className={styles.bundle} style={{ "--x": "50%" } as React.CSSProperties} data-dot-id={g.items.map((i) => i.id).join(" ")}>
                          <i />
                          <i />
                          <i />
                          <em>{g.items.length}</em>
                        </span>
                      ) : (
                        g.items.map((it) => (
                          <span key={it.id} className={styles.small} style={{ "--x": pct((it.at - g.month) / 1) } as React.CSSProperties} data-dot-id={it.id} />
                        ))
                      )}
                    </button>
                  );
                })}
                {/* 주요 행사: 위 시기 · 점 · 아래 이름 */}
                <ol className={styles.events}>
                  {s.events.map((e, i) => (
                    <li key={e.key} className={styles.event} data-ev data-x={(frac(s, e.at) * 100).toFixed(2)} style={{ "--x": pct(frac(s, e.at)), "--i": i } as React.CSSProperties}>
                      <span className={styles.when} data-text>
                        {e.month}월
                      </span>
                      <span className={styles.dot} data-dot-id={e.id} aria-hidden />
                      <span className={styles.name} data-text>
                        {e.label}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
              {open && (
                <div className={styles.detailWrap}>
                  <Details s={s} g={open} onClose={() => setOpenKey(null)} />
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {/* 휴대폰: 1학기 다음 2학기, 세로 타임라인 */}
      <ol className={styles.vertical}>
        {rows.map(({ s, groups: gs }) => (
          <li key={s.half} className={styles.vHalf}>
            <h2 className={styles.half}>
              {HALF_LABEL[s.half]}{" "}
              <span className={styles.vBasis}>
                {s.term}기 · {s.year} 지난 기록
              </span>
            </h2>
            <ol className={styles.vList}>
              {s.months.map((m) => {
                const evs = s.events.filter((e) => e.month === m);
                const g = gs.find((x) => x.month === m);
                if (evs.length === 0 && !g) return null;
                return [
                  ...evs.map((e, i) => (
                    <li key={e.key} className={styles.vEvent} style={{ "--i": i } as React.CSSProperties}>
                      <span className={styles.vDot} aria-hidden />
                      <span className={styles.vWhen}>{m}월</span>
                      <span className={styles.vName}>{e.label}</span>
                    </li>
                  )),
                  g && (
                    <li key={g.key} className={styles.vMinor}>
                      <button type="button" aria-expanded={openKey === `v${g.key}`} onClick={() => toggle(`v${g.key}`)}>
                        <span className={styles.vSmall} aria-hidden>
                          <i />
                          <i />
                          <i />
                        </span>
                        <span>
                          {m}월 봉사 · 버킷 활동 <b>{g.items.length}개</b>
                        </span>
                      </button>
                      {openKey === `v${g.key}` && <Details s={s} g={g} onClose={() => setOpenKey(null)} />}
                    </li>
                  ),
                ];
              })}
            </ol>
          </li>
        ))}
      </ol>

      <footer className={styles.next}>
        <p className={styles.nextLead}>기수마다 어떤 활동을 했는지는 전체 기록에서 달별로 볼 수 있어요.</p>
        <button type="button" ref={enterRef} className={styles.enter} onClick={onEnter}>
          전체 활동 기록 둘러보기
        </button>
      </footer>
    </section>
  );
});

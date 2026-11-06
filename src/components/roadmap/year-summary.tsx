// SCR-P05 로드맵 요약 '하이하이의 1년' (FN-P12a): 1 · 2학기 주요 흐름을 두 줄 리본으로(휴대폰은 세로 타임라인).
// 사진 없이 선과 면으로 된 작은 모션(행사마다 하나). 입장 연출이 끝나도 전체 일정은 그대로 남는다.
// 봉사 · 버킷은 기준 기수에 실제 기록이 있는 달에만 가는 선으로 잇는다.
"use client";

import { forwardRef, useMemo } from "react";
import type { FlowEvent, FlowKey, Semester } from "@/lib/semester";
import styles from "./year-summary.module.css";

type Props = { semesters: Semester[]; onEnter: () => void; entering: boolean; enterRef?: (el: HTMLButtonElement | null) => void };

/** 축 위 위치(0 ~ 1). 학기 첫 달 시작 ~ 끝 달 끝 */
const frac = (s: Semester, at: number) => (at - s.months[0]!) / (s.months.length || 1);

/** 리본 모양(가로 0 ~ 1000, 세로 0 ~ 60): 폭이 천천히 줄었다 늘며(비틀림) 뒷면이 보이는 구간은 아이보리 */
export function ribbonPath(seed: number, turns = 1.6) {
  const N = 120;
  const front: string[] = [];
  const back: string[] = [];
  let seg: { top: [number, number][]; bot: [number, number][]; side: number } | null = null;
  const flush = () => {
    if (!seg || seg.top.length < 2) return;
    const d = `M${seg.top.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L")}L${[...seg.bot].reverse().map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L")}Z`;
    (seg.side > 0 ? front : back).push(d);
  };
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = t * 1000;
    const y = 30 + Math.sin(t * Math.PI * 2 * 0.9 + seed) * 7;
    const c = Math.cos(t * Math.PI * 2 * turns + seed * 0.7);
    const half = 3 + Math.abs(c) * 19;
    const side = c >= 0 ? 1 : -1;
    if (!seg || seg.side !== side) {
      const last: [number, number][] | null = seg ? [seg.top.at(-1)!, seg.bot.at(-1)!] : null;
      flush();
      seg = { top: last ? [last[0]!] : [], bot: last ? [last[1]!] : [], side };
    }
    seg.top.push([x, y - half]);
    seg.bot.push([x, y + half]);
  }
  flush();
  return { front, back };
}

/** 가까운 행사 이름은 위아래로 나눠 겹치지 않게 */
function sides(events: FlowEvent[], s: Semester, gap: number) {
  const out: ("up" | "down")[] = [];
  let lastUp = -1;
  let lastDown = -1;
  events.forEach((e, i) => {
    const x = frac(s, e.at);
    const preferUp = i % 2 === 0;
    const upFree = lastUp < 0 || x - lastUp >= gap;
    const downFree = lastDown < 0 || x - lastDown >= gap;
    const side = preferUp ? (upFree || !downFree ? "up" : "down") : downFree || !upFree ? "down" : "up";
    if (side === "up") lastUp = x;
    else lastDown = x;
    out.push(side);
  });
  return out;
}

/** 이어진 달끼리 한 선으로 */
function runs(months: number[]) {
  const out: [number, number][] = [];
  for (const m of months) {
    const last = out.at(-1);
    if (last && last[1] === m - 1) last[1] = m;
    else out.push([m, m]);
  }
  return out;
}

/** 행사마다 선과 면으로 된 작은 모션(장식) */
function Motif({ k }: { k: FlowKey }) {
  return (
    <svg className={styles.motif} data-k={k} viewBox="0 0 48 48" aria-hidden>
      {k === "ot" && (
        // 흩어져 있던 작은 형태들이 한곳으로 모인다
        <g className={styles.gather}>
          {[
            [16, 18, -12, -10],
            [30, 16, 12, -12],
            [24, 26, 0, 14],
            [14, 30, -14, 8],
            [33, 30, 13, 10],
          ].map(([x, y, dx, dy], i) => (
            <circle key={i} cx={x} cy={y} r={i === 2 ? 5 : 3.6} style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, "--i": i } as React.CSSProperties} />
          ))}
        </g>
      )}
      {k === "dept" && (
        // 한 선이 세 갈래로 나뉜다
        <g className={styles.draw}>
          <path d="M6 24 H20" />
          <path d="M20 24 C28 24 30 12 42 12" />
          <path d="M20 24 H42" />
          <path d="M20 24 C28 24 30 36 42 36" />
          <circle cx="42" cy="12" r="2.6" className={styles.fill} />
          <circle cx="42" cy="24" r="2.6" className={styles.fill} />
          <circle cx="42" cy="36" r="2.6" className={styles.fill} />
        </g>
      )}
      {k === "mt" && (
        // 산 능선이 그려지고 해가 떠오른다
        <g className={styles.draw}>
          <path d="M4 38 L18 18 L26 28 L32 20 L44 38 Z" />
          <circle cx="34" cy="11" r="4" className={styles.rise} />
        </g>
      )}
      {k === "group" && (
        // 작은 원들이 서로 겹치며 한 조가 된다
        <g className={styles.gather}>
          {[
            [18, 20, -10, 0],
            [30, 20, 10, 0],
            [24, 30, 0, 10],
          ].map(([x, y, dx, dy], i) => (
            <circle key={i} cx={x} cy={y} r={8} className={styles.ring} style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, "--i": i } as React.CSSProperties} />
          ))}
        </g>
      )}
      {k === "hof" && (
        // 잔이 그려지고 작은 방울이 올라온다
        <g className={styles.draw}>
          <path d="M14 16 H32 V36 Q32 40 28 40 H18 Q14 40 14 36 Z" />
          <path d="M32 21 H36 Q39 21 39 25 V28 Q39 32 35 32 H32" />
          {[
            [19, 30],
            [24, 26],
            [27, 32],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.8} className={styles.bubble} style={{ "--i": i } as React.CSSProperties} />
          ))}
        </g>
      )}
      {k === "closing" && (
        // 원이 한 바퀴 닫히며 한 학기를 마무리한다
        <g className={styles.draw}>
          <circle cx="24" cy="24" r="15" className={styles.loop} />
          <circle cx="24" cy="24" r="4.5" className={`${styles.fill} ${styles.rise}`} />
        </g>
      )}
    </svg>
  );
}

const HALF_LABEL = { 1: "1학기", 2: "2학기" } as const;

export const YearSummary = forwardRef<HTMLElement, Props>(function YearSummary({ semesters, onEnter, entering, enterRef }, ref) {
  const rows = useMemo(
    () =>
      semesters.map((s, r) => ({
        s,
        path: ribbonPath(r * 2.3 + 0.6, r === 0 ? 1.6 : 1.4),
        sideWide: sides(s.events, s, 0.16),
      })),
    [semesters],
  );
  const basis = semesters.map((s) => `${HALF_LABEL[s.half]}는 ${s.term}기`).join(", ");

  return (
    <section ref={ref} className={styles.summary} aria-labelledby="year-title" data-entering={entering || undefined}>
      <header className={styles.head}>
        <h1 id="year-title" className={styles.title}>
          하이하이의 1년
        </h1>
        <p className={styles.lead}>학기마다 이렇게 흘러가요. 주요 행사 사이사이에 봉사와 버킷이 이어져요.</p>
      </header>

      {/* 데스크톱: 위 1학기 · 아래 2학기 두 줄 리본 */}
      <ol className={styles.rows}>
        {rows.map(({ s, path, sideWide }, r) => (
          <li key={s.half} className={styles.row} style={{ "--r": r } as React.CSSProperties}>
            <h2 className={styles.half}>{HALF_LABEL[s.half]}</h2>
            <div className={styles.track}>
              <svg className={styles.ribbon} viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden data-ribbon={r}>
                {path.back.map((d, i) => (
                  <path key={`b${i}`} d={d} className={styles.back} />
                ))}
                {path.front.map((d, i) => (
                  <path key={`f${i}`} d={d} className={styles.front} />
                ))}
              </svg>
              <ol className={styles.events}>
                {s.events.map((e, i) => (
                  <li
                    key={e.key}
                    className={styles.event}
                    data-side={sideWide[i]}
                    style={{ "--x": `${(frac(s, e.at) * 100).toFixed(2)}%`, "--i": i } as React.CSSProperties}
                  >
                    <span className={styles.dot} aria-hidden />
                    <Motif k={e.key} />
                    <span className={styles.label}>
                      <span className={styles.name}>{e.label}</span>
                      <span className={styles.when}>{e.month}월</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className={styles.lines} aria-label={`${HALF_LABEL[s.half]} 봉사 · 버킷이 있었던 달`}>
                {(["service", "bucket"] as const).map((kind) => (
                  <div key={kind} className={styles.line} data-kind={kind}>
                    <span className={styles.lineTag}>{kind === "service" ? "봉사" : "버킷"}</span>
                    {runs(s[kind]).map(([a, b]) => (
                      <span
                        key={a}
                        className={styles.run}
                        style={{ "--a": `${(frac(s, a) * 100).toFixed(2)}%`, "--b": `${(frac(s, b + 1) * 100).toFixed(2)}%` } as React.CSSProperties}
                      />
                    ))}
                    <span className="hero-sr">{s[kind].map((m) => `${m}월`).join(", ")}</span>
                  </div>
                ))}
              </div>
              <ol className={styles.months} aria-hidden>
                {s.months.map((m) => (
                  <li key={m} style={{ "--x": `${(frac(s, m + 0.5) * 100).toFixed(2)}%` } as React.CSSProperties}>
                    {m}월
                  </li>
                ))}
              </ol>
            </div>
          </li>
        ))}
      </ol>

      {/* 휴대폰: 두 학기를 차례로 읽는 세로 타임라인 */}
      <ol className={styles.vertical}>
        {semesters.map((s) => (
          <li key={s.half} className={styles.vHalf}>
            <h2 className={styles.half}>{HALF_LABEL[s.half]}</h2>
            <ol className={styles.vList}>
              {s.months.map((m) => {
                const here = s.events.filter((e) => e.month === m);
                const svc = s.service.includes(m);
                const bkt = s.bucket.includes(m);
                return (
                  <li key={m} className={styles.vMonth} data-empty={here.length === 0 || undefined}>
                    <span className={styles.vWhen}>{m}월</span>
                    <span className={styles.vRibbon} aria-hidden />
                    <span className={styles.vLine} data-kind="service" data-on={svc || undefined} aria-hidden />
                    <span className={styles.vLine} data-kind="bucket" data-on={bkt || undefined} aria-hidden />
                    <div className={styles.vBody}>
                      {here.map((e, i) => (
                        <p key={e.key} className={styles.vEvent} style={{ "--i": i } as React.CSSProperties}>
                          <Motif k={e.key} />
                          <span className={styles.name}>{e.label}</span>
                        </p>
                      ))}
                      {(svc || bkt) && (
                        <p className={styles.vTags}>
                          {svc && <span data-kind="service">봉사</span>}
                          {bkt && <span data-kind="bucket">버킷</span>}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>

      <footer className={styles.next}>
        <p className={styles.basis}>{basis} 활동 기록을 기준으로 했어요.</p>
        <p className={styles.nextLead}>기수마다 어떤 활동을 했는지는 전체 기록에서 달별로 볼 수 있어요.</p>
        <button type="button" ref={enterRef} className={styles.enter} onClick={onEnter}>
          전체 활동 기록 보기
        </button>
      </footer>
    </section>
  );
});

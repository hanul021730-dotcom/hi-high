"use client";
// SCR-P05 로드맵 연혁 (FN-P12, FN-P12a, 2026-11-09): 기수마다 가로 선 하나(휴대폰은 세로), 날짜 자리에 별빛.
// 주요 행사(OT · MT · 부서부원 모집 · 친목조 · 일일호프 · 종강총회 등) = 선 위 큰 초록 별 + 이름.
// 그 밖의 활동 = 선 둘레 작은 별(봉사 초록 · 버킷 금빛 · 그 밖 세이지). 올리면(휴대폰은 탭) 활동 이름이 뜬다.
// 자리는 날짜 · 활동 id로만 정해서 새로고침 · 활동 추가에도 섞이지 않는다.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatRoadmapRange, type RoadmapKind } from "@/lib/schemas/roadmap";
import styles from "./history.module.css";

export type HistoryItem = {
  id: string;
  term: number;
  start: string;
  end: string | null;
  title: string;
  /** 짧은 표시명(주요 행사 이름표). 원래 이름은 말풍선에 */
  short: string;
  kind: RoadmapKind;
  major: boolean;
  status: "past" | "upcoming";
};

type Dot = HistoryItem & { x: number; /** 휴대폰 세로 위치(활동 많은 달은 길게) */ y: number; o: number; tone: "green" | "gold" | "sage" };
type Term = { term: number; first: string; last: string; months: string[]; /** 휴대폰: 달마다 높이 비율, 합계 */ weights: number[]; wsum: number; dots: Dot[] };

const addMonth = (ym: string, n: number) => {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7)) - 1 + n;
  return `${y + Math.floor(m / 12)}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}`;
};
const daysIn = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
function hash(s: string, k: number) {
  let h = 2166136261 ^ k;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}
const toneOf = (it: HistoryItem): Dot["tone"] => (it.major || it.kind === "봉사" ? "green" : it.kind === "버킷" ? "gold" : "sage");

function buildTerms(items: HistoryItem[]): Term[] {
  const terms = [...new Set(items.map((i) => i.term))].sort((a, b) => a - b);
  return terms.map((term) => {
    const own = items.filter((i) => i.term === term).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
    const first = own[0]!.start.slice(0, 7);
    const last = own.at(-1)!.start.slice(0, 7);
    const months: string[] = [];
    for (let ym = first; ym <= last; ym = addMonth(ym, 1)) months.push(ym);
    const weights = months.map((ym) => Math.max(1, own.filter((i) => i.start.startsWith(ym)).length / 4));
    const wsum = weights.reduce((a, b) => a + b, 0);
    const before = weights.map((_, i) => weights.slice(0, i).reduce((a, b) => a + b, 0));
    const dots = own.map((it) => {
      const ym = it.start.slice(0, 7);
      const mi = months.indexOf(ym);
      const inMonth = (Number(it.start.slice(8, 10)) - 0.5) / daysIn(ym);
      const x = (mi + inMonth) / months.length;
      const y = (before[mi]! + inMonth * weights[mi]!) / wsum;
      // 작은 별: 선 위아래로 흩어 놓되 선 가까이(주요 행사 이름 자리)는 비운다
      const side = hash(it.id, 1) < 0.5 ? -1 : 1;
      const o = it.major ? 0 : side * (0.38 + 0.62 * hash(it.id, 2));
      const jitter = it.major ? 0 : (hash(it.id, 3) - 0.5) * 0.012;
      return { ...it, x: Math.min(0.995, Math.max(0.005, x + jitter)), y, o, tone: toneOf(it) };
    });
    return { term, first, last, months, weights, wsum, dots };
  });
}

export function RoadmapHistory({ items, scheduleFailed }: { items: HistoryItem[]; scheduleFailed: boolean }) {
  const terms = useMemo(() => buildTerms(items), [items]);
  const [open, setOpen] = useState<string | null>(null); // 탭으로 연 말풍선(휴대폰)
  const rootRef = useRef<HTMLDivElement>(null);

  // 주요 행사 이름이 서로 겹치면 위아래로 번갈아 비킨다(글자 크기는 그대로)
  useLayoutEffect(() => {
    const fit = () => {
      rootRef.current?.querySelectorAll<HTMLElement>("[data-track]").forEach((track) => {
        const vertical = getComputedStyle(track).getPropertyValue("--vertical").trim() === "1";
        // 날짜가 붙은 주요 행사 별(예: OT 다음 날 부서 모집)은 선을 따라 조금 떼어 놓는다(둘 다 누를 수 있게)
        let prev = -Infinity;
        for (const wrap of track.querySelectorAll<HTMLElement>("li[data-major]")) {
          wrap.style.removeProperty("--nx");
          wrap.style.removeProperty("--ny");
          const q = wrap.getBoundingClientRect();
          const at = vertical ? q.top : q.left;
          const need = prev + 44 - at;
          if (need > 0) wrap.style.setProperty(vertical ? "--ny" : "--nx", `${need}px`);
          prev = at + Math.max(0, need);
        }
        const labels = [...track.querySelectorAll<HTMLElement>("[data-label]")];
        const placed: DOMRect[] = [];
        for (const el of labels) {
          delete el.dataset.flip;
          el.style.removeProperty("--push");
          let r = el.getBoundingClientRect();
          const hit = () => placed.some((q) => r.left < q.right + 8 && r.right > q.left - 8 && r.top < q.bottom + 4 && r.bottom > q.top - 4);
          if (hit() && !vertical) {
            el.dataset.flip = "";
            r = el.getBoundingClientRect();
          }
          // 그래도 겹치면(세로 화면 등) 겹친 만큼 밀어 낸다
          let push = 0;
          while (hit() && push < 200) {
            push += 8;
            el.style.setProperty("--push", `${push}px`);
            r = el.getBoundingClientRect();
          }
          placed.push(r);
        }
        // 작은 별끼리(또는 주요 행사 별 · 이름과) 너무 붙으면 흩어지는 방향으로 조금씩 옮긴다(누르기 쉽게)
        const keep: { x: number; y: number }[] = [...track.querySelectorAll<HTMLElement>("[data-major] [data-dot]")].map((d) => {
          const q = d.getBoundingClientRect();
          return { x: q.left + q.width / 2, y: q.top + q.height / 2 };
        });
        const box = track.getBoundingClientRect();
        const MIN = vertical ? 30 : 26;
        for (const wrap of track.querySelectorAll<HTMLElement>("li[style]:not([data-major])")) {
          if (!wrap.querySelector("[data-dot]")) continue;
          wrap.style.removeProperty("--nx");
          wrap.style.removeProperty("--ny");
          const q = wrap.getBoundingClientRect();
          const cx = q.left;
          const cy = q.top;
          const steps = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
          let best = { dx: 0, dy: 0 };
          search: for (const a of steps) {
            for (const b of [0, 1, -1]) {
              const dx = vertical ? a * 14 : b * 12;
              const dy = vertical ? b * 12 : a * 14;
              const x = cx + dx;
              const y = cy + dy;
              if (x < box.left + 6 || x > box.right - 6 || y < box.top + 6 || y > box.bottom - 6) continue;
              if (labels.some((l) => {
                const r = l.getBoundingClientRect();
                return x > r.left - 10 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 10;
              })) continue;
              if (keep.every((k) => Math.hypot(k.x - x, k.y - y) >= MIN)) {
                best = { dx, dy };
                break search;
              }
            }
          }
          if (best.dx || best.dy) {
            wrap.style.setProperty("--nx", `${best.dx}px`);
            wrap.style.setProperty("--ny", `${best.dy}px`);
          }
          keep.push({ x: cx + best.dx, y: cy + best.dy });
        }
      });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [terms]);

  // 말풍선 밖을 누르면 닫기
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest("[data-dot]")) setOpen(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={styles.history}>
      <p className={styles.legend}>
        <span data-tone="green" data-big>
          주요 행사
        </span>
        <span data-tone="green">봉사</span>
        <span data-tone="gold">버킷</span>
        <span data-tone="sage">그 밖의 활동</span>
        <span className={styles.hint}>작은 별에 마우스를 올리면(휴대폰은 탭) 활동 이름이 보여요.</span>
      </p>
      {scheduleFailed && <p className={styles.note}>신청 사이트 일정을 불러오지 못해 지난 기록만 보여요.</p>}
      <ol className={styles.terms}>
        {terms.map((t) => (
          <li key={t.term} className={styles.term}>
            <header className={styles.termHead}>
              <h2>{t.term}기</h2>
              <p>
                {t.first.replace("-", ".")} – {t.last.replace("-", ".")} · 활동 {t.dots.length}개
              </p>
            </header>
            <div className={styles.track} data-track style={{ "--months": t.months.length, "--wsum": t.wsum } as React.CSSProperties}>
              <span className={styles.line} aria-hidden />
              <ol className={styles.months} aria-hidden>
                {t.months.map((ym, i) => (
                  <li key={ym} style={{ "--x": (i + 0.5) / t.months.length, "--y": (t.weights.slice(0, i).reduce((a, b) => a + b, 0) + t.weights[i]! / 2) / t.wsum } as React.CSSProperties}>
                    {Number(ym.slice(5, 7))}월
                  </li>
                ))}
              </ol>
              <ul className={styles.dots}>
                {t.dots.map((d) => {
                  const edge = d.x < 0.14 ? "start" : d.x > 0.86 ? "end" : undefined;
                  return (
                    <li key={d.id} className={styles.dotWrap} data-major={d.major || undefined} style={{ "--x": d.x, "--y": d.y, "--o": d.o, "--a": Math.abs(d.o), "--tw": `${(3.2 + hash(d.id, 4) * 3.4).toFixed(2)}s`, "--td": `${(-hash(d.id, 5) * 6).toFixed(2)}s` } as React.CSSProperties}>
                      <button
                        type="button"
                        className={styles.dot}
                        data-dot
                        data-tone={d.tone}
                        data-upcoming={d.status === "upcoming" || undefined}
                        data-open={open === d.id || undefined}
                        data-edge={edge}
                        aria-label={`${d.title}, ${d.start.slice(0, 4)}. ${formatRoadmapRange(d.start, d.end)}, ${d.kind}${d.status === "upcoming" ? ", 예정" : ""}`}
                        onClick={() => setOpen((v) => (v === d.id ? null : d.id))}
                      >
                        <span className={styles.star} aria-hidden>
                          <i />
                        </span>
                        <span className={styles.tip} role="tooltip">
                          <b>{d.title}</b>
                          <span>
                            {formatRoadmapRange(d.start, d.end)} · {d.kind}
                            {d.status === "upcoming" ? " · 예정" : ""}
                          </span>
                        </span>
                      </button>
                      {d.major && (
                        <span className={styles.label} data-label aria-hidden>
                          {d.short || d.title}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

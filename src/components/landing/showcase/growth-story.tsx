"use client";
// SCR-P01 About 다음 성장 이야기 (운영 기간 · 누적 회원). 화면에 붙은 무대 하나에서 스크롤 진행도(p)를 바로 따라간다(보간 없음, 휠 · 터치 가로채지 않음).
// ① 연도 진행(p 0~0.68, 2026-11-13 다시 구성): 겹치지 않는 세 자리로 나눈다.
//    왼쪽 위 = 연도(숫자판처럼 한 해씩 위로 넘어감), 오른쪽 위 = 그 연도의 누적 회원 · 운영 기간,
//    아래 = 화면 폭 그래프(짙은 선 + 연두 그라데이션, 선 머리에서 연도 눈금까지 점선). 맨 아래 연도 눈금은 지금 연도만 진하게.
// ② 대시보드 전환(p 0.7~0.92): 가운데 연도는 작아지며 오른쪽 위로, 같은 그래프는 줄어들어 아래로, 누적 회원 숫자는 숫자 칸으로 옮겨 가고
//    둥근 테두리 하나 안에 운영 기간 · 누적 회원 · 현재 활동 회원 · 운영 기수가 여백으로 나뉘어 놓인다. 축 · 눈금이 선명해진다.
// 모션 줄이기 · 스크립트 실패 시에는 최종 대시보드(--t: 1).
// 데이터: Config term_member_counts(기수별 인원). 그래프는 기수마다 누적값 점(1기 · 2기 …)을 찍고 숫자 눈금 없이 기수만 표시한다(2026-11-12).
//   오른쪽 누적 회원 숫자는 연도별 누적값(한 해 두 기수로 나눔, 마지막 해는 누적 회원 합계와 맞춤).
// '애니메이션 건너뛰기'(오른쪽 아래): 누르면 바로 대시보드 자리로 가서 고정(다음 스크롤은 다음 섹션).
import { useEffect, useMemo, useRef } from "react";
import styles from "./growth-story.module.css";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const fmt = (n: number) => n.toLocaleString("ko-KR");
const W = 1000;
const H = 400;
const PAD = 24;
const SEEN_KEY = "hihigh-growth-seen";
const MAX_SPEED = 0.26; // 보여 주는 진행도의 최대 빠르기(초당). 연도 구간(0~0.68)이 적어도 약 2.6초 걸린다.

type Props = { foundedYear: number; currentYear: number; termCounts: number[]; total: number; members: number; term: number };

/** 연도별 누적 회원: 기수를 연도 수로 고르게 나눠(보통 한 해 두 기수) 그해 마지막 기수까지 더한다. */
export function yearlyTotals(foundedYear: number, currentYear: number, termCounts: number[], total: number) {
  const years = foundedYear > 0 && currentYear >= foundedYear ? Array.from({ length: currentYear - foundedYear + 1 }, (_, i) => foundedYear + i) : [currentYear];
  const per = termCounts.length / years.length;
  let acc = 0;
  let used = 0;
  const values = years.map((_, i) => {
    const upto = i === years.length - 1 ? termCounts.length : Math.round((i + 1) * per);
    while (used < upto) acc += termCounts[used++] ?? 0;
    return acc;
  });
  if (total > 0) values[values.length - 1] = total;
  return { years, values };
}

export function GrowthStory({ foundedYear, currentYear, termCounts, total, members, term }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const { years, values } = useMemo(() => yearlyTotals(foundedYear, currentYear, termCounts, total), [foundedYear, currentYear, termCounts, total]);
  const n = years.length;
  // 그래프 점: 기수별 누적(실제 기수 인원). 기수 기록이 없으면 연도별 값으로
  const termTotals = useMemo(() => termCounts.reduce<number[]>((out, c) => [...out, (out.at(-1) ?? 0) + c], []), [termCounts]);
  const series = termTotals.length >= 2 ? termTotals : values;
  const m = series.length;
  const max = Math.max(1, ...series);
  const pts = series.map((v, i) => ({ x: m === 1 ? W : (i / (m - 1)) * W, y: H - PAD - (v / max) * (H - PAD * 2) }));
  const byTerm = termTotals.length >= 2;
  // 부드러운 곡선(이웃 점 기울기로 만든 3차 곡선)
  const line = pts
    .map((pt, i) => {
      if (i === 0) return `M${pt.x},${pt.y}`;
      const a = pts[i - 2] ?? pts[i - 1]!;
      const b = pts[i - 1]!;
      const c = pts[i + 1] ?? pt;
      const c1 = { x: b.x + (pt.x - a.x) / 6, y: b.y + (pt.y - a.y) / 6 };
      const c2 = { x: pt.x - (c.x - b.x) / 6, y: pt.y - (c.y - b.y) / 6 };
      return `C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${pt.x},${pt.y}`;
    })
    .join(" ");
  const area = `${line} L${W},${H} L0,${H} Z`;
  const opYears = (y: number) => (foundedYear > 0 ? Math.max(0, y - foundedYear) : 0);
  const finalYears = opYears(currentYear);

  useEffect(() => {
    const track = root.current;
    if (!track) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const reel = Array.from(track.querySelectorAll<HTMLElement>("[data-year]"));
    const clip = track.querySelector<SVGRectElement>("[data-clip]");
    const dot = track.querySelector<HTMLElement>("[data-dot]");
    const totalEl = track.querySelector<HTMLElement>("[data-total]");
    const run = track.querySelector<HTMLElement>("[data-run]");
    let frame = 0;
    let lastYear = -1;

    const marks = Array.from(track.querySelectorAll<HTMLElement>("[data-mark]"));
    const guide = track.querySelector<HTMLElement>("[data-guide]");
    const ticksEl = Array.from(track.querySelectorAll<HTMLElement>("[data-tick]"));
    const yAt = (frac: number) => {
      // frac: 0 ~ 1 (가로 위치) → 그래프 높이(0~1, 위가 0)
      const g = frac * (m - 1);
      const i = Math.min(m - 1, Math.floor(g));
      const k = g - i;
      const a = pts[i]!;
      const b = pts[i + 1] ?? a;
      return (a.y + (b.y - a.y) * k) / H;
    };
    const paint = (p: number) => {
      const f = n === 1 ? 0 : clamp01(p / 0.68) * (n - 1); // 지금 연도 위치(소수)
      const raw = clamp01((p - 0.7) / 0.22); // 대시보드 전환
      const t = ease(raw);
      // 연도는 먼저 작아지며 위로 올라가고(겹치지 않게), 누적 회원 숫자는 조금 늦게 칸으로 옮겨 간다
      track.style.setProperty("--t", t.toFixed(4));
      track.style.setProperty("--ty", ease(clamp01(raw * 1.7)).toFixed(4));
      track.style.setProperty("--tt", ease(clamp01((raw - 0.25) / 0.75)).toFixed(4));
      track.style.setProperty("--f", f.toFixed(4));
      // 연도 숫자판: 한 칸짜리 창(.years의 clip-path) 안에서 한 해씩 위로 넘어간다. 이야기 동안은 왼쪽 정렬, 대시보드에서는 가운데 정렬
      reel.forEach((el, i) => {
        const d = Math.abs(i - f);
        el.style.transform = `translate(calc(-50% * var(--ty)), calc(${(i - f).toFixed(4)} * var(--gap) - 50%))`;
        el.style.opacity = d > 1.2 ? "0" : i === Math.round(f) ? "1" : (1 - t).toFixed(3);
      });
      const frac = n === 1 ? 1 : f / (n - 1);
      clip?.setAttribute("width", String(Math.max(0.001, frac * W)));
      if (dot) {
        dot.style.left = `${(frac * 100).toFixed(3)}%`;
        dot.style.top = `${(yAt(frac) * 100).toFixed(3)}%`;
      }
      // 선 머리에서 연도 눈금까지 내려오는 점선
      if (guide) {
        guide.style.left = `${(frac * 100).toFixed(3)}%`;
        guide.style.top = `${(yAt(frac) * 100).toFixed(3)}%`;
      }
      const nowIndex = Math.round(f);
      ticksEl.forEach((el, i) => el.toggleAttribute("data-on", i === nowIndex));
      // 기수 점: 선이 지나간 기수만 보인다
      marks.forEach((el, i) => el.toggleAttribute("data-on", m === 1 || i / (m - 1) <= frac + 0.0005));
      const i = Math.min(n - 1, Math.floor(f));
      const v = Math.round(values[i]! + ((values[i + 1] ?? values[i]!) - values[i]!) * (f - i));
      if (totalEl) totalEl.textContent = fmt(v);
      const year = years[Math.round(f)]!;
      if (year !== lastYear && run) {
        lastYear = year;
        const yrs = opYears(year);
        run.textContent = yrs > 0 ? `운영 ${yrs}년` : "운영 첫해";
      }
    };
    // 보여 주는 진행도는 스크롤을 바로 따라가지 않고 빠르기 상한(MAX_SPEED)을 두고 쫓아간다.
    // 자석 스크롤로 한 번에 넘어와도 연도가 한 해씩 읽히는 속도로 올라간다. 대시보드까지 한 번 가면 그 상태로 고정.
    // 이 탭에서 한 번 대시보드까지 봤으면 다른 페이지에 갔다 와도 처음부터 대시보드(잘린 한 화면)로 둔다
    const remember = () => {
      try {
        window.sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* 기억 못 해도 동작에는 문제없음 */
      }
    };
    const seen = () => {
      try {
        return window.sessionStorage.getItem(SEEN_KEY) === "1";
      } catch {
        return false;
      }
    };
    let target = 0;
    let shown = 0;
    let last = 0;
    let done = false;
    const measure = () => {
      const r = track.getBoundingClientRect();
      // 무대(100svh) 높이 기준: 휴대폰 주소창이 들락날락해도 진행도가 튀지 않게
      const stageH = (track.firstElementChild as HTMLElement | null)?.offsetHeight || window.innerHeight;
      const span = Math.max(1, track.offsetHeight - stageH);
      return clamp01(-r.top / span);
    };
    const lock = () => {
      done = true;
      track.setAttribute("data-done", "");
      paint(1);
      remember();
      // 고정된 뒤에는 같은 대시보드 화면에서 여러 번 멈추지 않게 앞쪽 멈춤 자리를 뺀다
      track.querySelectorAll<HTMLElement>("[data-snap]").forEach((el) => {
        if (el.dataset.p === "1") return;
        el.removeAttribute("data-snap");
        el.hidden = true;
      });
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      waitIdle();
    };
    // 고정 뒤: 연도가 올라가던 스크롤 길이(무대 아래 구간)를 잘라 대시보드를 한 화면짜리 구간으로 만든다.
    // 손을 떼고 스크롤이 멈췄을 때 한 프레임 안에서 자르고 그만큼 스크롤 위치를 당겨, 보던 화면은 그대로다.
    let idle = 0;
    let touching = false;
    const collapse = () => {
      if (touching) return onIdleScroll();
      const stageH = (track.firstElementChild as HTMLElement | null)?.offsetHeight || window.innerHeight;
      const span = Math.max(0, track.offsetHeight - stageH);
      const passed = -track.getBoundingClientRect().top; // 무대 맨 위를 지나 내려간 거리
      // 자르기 전에 목표 위치를 정해 둔다(자르는 순간 브라우저가 스냅 자리로 먼저 옮길 수 있음)
      const to = passed > 0 ? window.scrollY - Math.min(passed, span) : -1;
      track.setAttribute("data-collapsed", "");
      const keep = track.querySelector<HTMLElement>('[data-p="1"]');
      if (keep) keep.style.top = "0";
      if (to >= 0) window.scrollTo({ top: to, behavior: "instant" });
      stopIdle();
    };
    const onIdleScroll = () => {
      clearTimeout(idle);
      idle = window.setTimeout(collapse, 260);
    };
    const onTouch = (event: TouchEvent) => {
      touching = event.type === "touchstart" || event.type === "touchmove";
      if (!touching) onIdleScroll();
    };
    const waitIdle = () => {
      window.addEventListener("scroll", onIdleScroll, { passive: true });
      window.addEventListener("touchstart", onTouch, { passive: true });
      window.addEventListener("touchend", onTouch, { passive: true });
      window.addEventListener("touchcancel", onTouch, { passive: true });
      onIdleScroll();
    };
    const stopIdle = () => {
      clearTimeout(idle);
      window.removeEventListener("scroll", onIdleScroll);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchend", onTouch);
      window.removeEventListener("touchcancel", onTouch);
    };
    const update = (now: number) => {
      frame = 0;
      if (done) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const gap = target - shown;
      const move = Math.sign(gap) * Math.min(Math.abs(gap) * (1 - Math.exp(-5 * dt)), MAX_SPEED * dt);
      shown = Math.abs(gap) < 0.0005 ? target : shown + move;
      paint(shown);
      if (shown >= 0.92) return lock(); // 대시보드가 다 만들어진 순간(이후 화면은 같다)
      if (shown !== target) frame = requestAnimationFrame(update);
      else last = 0;
    };
    let finishing = false;
    // '애니메이션 건너뛰기': 대시보드 자리(진행도 1)로 바로 가서 고정
    const skipBtn = track.querySelector<HTMLButtonElement>("[data-skip]");
    const skip = () => {
      if (done) return;
      const end = track.querySelector<HTMLElement>('[data-p="1"]');
      if (end) window.scrollTo({ top: end.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
      cancelAnimationFrame(frame);
      frame = 0;
      shown = target = 1;
      lock();
      track.querySelector<HTMLElement>("[data-board]")?.focus({ preventScroll: true });
    };
    skipBtn?.addEventListener("click", skip);
    const request = () => {
      if (done) return;
      // 대시보드 자리까지 한 번 내려왔으면 바로 위로 올려도 끝까지 마저 그리고 고정 · 자르기(중간에 멈춰 긴 구간이 남지 않게)
      const now = measure();
      if (now >= 0.92) finishing = true;
      target = finishing ? 1 : now;
      if (!frame) frame = requestAnimationFrame(update);
    };
    try {
      target = shown = reduce ? 1 : measure();
      // 이미 지나온 자리에서 열었으면(새로고침 등) 바로 대시보드
      if (reduce || shown >= 0.92 || seen()) {
        done = true;
        track.setAttribute("data-done", "");
        paint(1);
      } else paint(shown);
      track.setAttribute("data-ready", "");
    } catch (error) {
      console.warn("growth story init failed", error);
      return;
    }
    if (done) {
      if (!reduce) {
        lock();
        stopIdle();
        collapse(); // 바로 자른다(지금 보는 화면은 그대로 두고 스크롤 위치만 맞춘다)
      }
      return stopIdle;
    }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      skipBtn?.removeEventListener("click", skip);
      stopIdle();
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
    // pts · values는 props에서만 바뀐다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, m, max]);

  const last = values[values.length - 1] ?? 0;
  const ticks = [0, 0.5, 1].map((k) => Math.round(max * k)); // 숫자 없이 옅은 안내선만

  return (
    <div ref={root} className={styles.track} style={{ "--n": n } as React.CSSProperties}>
      <div className={styles.stage}>
        <div className={styles.frame} aria-hidden />

        {/* 그래프: 이야기 동안은 뒤에 옅게, 대시보드에서는 아래 칸으로 줄어들며 축이 드러난다 */}
        <div className={styles.graph} aria-hidden>
          <div className={styles.plot}>
            {ticks.map((v, i) => (
              <span key={i} className={styles.gridLine} style={{ "--y": 1 - (PAD + (v / max) * (H - PAD * 2)) / H } as React.CSSProperties} />
            ))}
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
              <defs>
                <clipPath id="growth-clip">
                  <rect data-clip x="0" y="0" width={W} height={H} />
                </clipPath>
                <linearGradient id="growth-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" className={styles.fillTop} />
                  <stop offset="1" className={styles.fillBottom} />
                </linearGradient>
              </defs>
              <g clipPath="url(#growth-clip)">
                <path className={styles.area} d={area} />
                <path className={styles.line} d={line} />
              </g>
            </svg>
            {byTerm &&
              pts.map((pt, i) => (
                <span
                  key={i}
                  className={styles.mark}
                  data-mark
                  data-even={(i + 1) % 2 === 0 && i !== m - 1 ? "" : undefined}
                  style={{ left: `${(pt.x / W) * 100}%`, top: `${(pt.y / H) * 100}%` } as React.CSSProperties}
                >
                  <i>{i + 1}기</i>
                </span>
              ))}
            <span className={styles.guide} data-guide style={{ left: "100%", top: `${((pts[pts.length - 1]?.y ?? 0) / H) * 100}%` }} />
            <span className={styles.dot} data-dot style={{ left: "100%", top: `${((pts[pts.length - 1]?.y ?? 0) / H) * 100}%` }} />
          </div>
          <div className={styles.axis}>
            {years.map((y, i) => (
              <span key={y} data-tick data-on={i === n - 1 ? "" : undefined} style={{ "--x": n === 1 ? 1 : i / (n - 1) } as React.CSSProperties}>
                {y}
              </span>
            ))}
          </div>
        </div>

        {/* 연도 띠 → 대시보드 오른쪽 위 연도 */}
        <div className={styles.years} aria-hidden>
          {years.map((y, i) => (
            <span key={y} className={styles.year} data-year style={i === n - 1 ? undefined : { opacity: 0 }}>
              {y}
            </span>
          ))}
        </div>

        {/* 오른쪽 수치 → 대시보드 누적 회원 칸 */}
        <div className={styles.totalBox} data-board tabIndex={-1}>
          <p className={styles.label}>누적 회원</p>
          <p className={styles.totalValue}>
            <b data-total>{fmt(last)}</b>
            <small>명</small>
          </p>
          <p className={styles.run} data-run aria-hidden>
            {finalYears > 0 ? `운영 ${finalYears}년` : "운영 첫해"}
          </p>
        </div>

        {/* 대시보드에서만 나타나는 나머지 지표 */}
        <dl className={styles.metrics}>
          <div className={styles.mRun}>
            <dt>운영 기간</dt>
            <dd>
              <b>{finalYears || "-"}</b>
              <small>년</small>
            </dd>
          </div>
          <div className={styles.mNow}>
            <dt>현재 활동 회원</dt>
            <dd>
              <b>{members ? fmt(members) : "-"}</b>
              <small>명</small>
            </dd>
          </div>
          <div className={styles.mTerm}>
            <dt>운영 기수</dt>
            <dd>
              <b>{term || "-"}</b>
              <small>기</small>
            </dd>
          </div>
        </dl>
        <button type="button" className={styles.skip} data-skip>
          애니메이션 건너뛰기
        </button>
        <p className={styles.srOnly}>
          {years[0]}년부터 {currentYear}년까지 누적 회원 {fmt(last)}명, 운영 기간 {finalYears}년, 현재 활동 회원 {fmt(members)}명, 운영 기수 {term}기.
        </p>
      </div>
      {/* 멈추는 자리: 이야기 시작 · 마지막 연도 · 대시보드(진행도 0 · 0.68 · 1, 무대 아래 200svh 구간) */}
      {[0, 0.68, 1].map((p) => (
        <span key={p} className="snap-point" data-snap="growth" data-p={p} style={{ top: `${p * 200}svh` }} aria-hidden />
      ))}
    </div>
  );
}

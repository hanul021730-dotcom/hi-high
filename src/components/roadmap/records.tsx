"use client";
// SCR-P05 전체 활동 기록 (FN-P12) — D-05(2026-11-16) 한 기수 한눈에: 기수 탭 → 요약 한 줄 + 종류 고르기(봉사 · 버킷 · 행사) → 달 칸을 옆으로 나란히.
// 달 칸은 좌우로 넘긴다(손가락 · 트랙패드 · 가로 스크롤바 · 화살표 버튼). 지금 기수는 가장 최근 달이 보이게 오른쪽 끝에서 시작한다.
// 한눈에 들어오게 조각은 한 줄(종류 점 · 날짜 · 이름, 길면 …) — 활동이 많은 달도 한 화면 안에 들어온다(2차).
// 달 칸 안에 활동 조각(종류 점 · 날짜 · 이름). 다가오는 활동은 연두 조각 + '예정', 주요 행사는 굵게. 종류를 고르면 나머지가 옅어진다(지우지 않음). 사진은 쓰지 않는다.
// 조각을 고르면 데스크톱은 오른쪽, 휴대폰은 아래 정보 영역에 활동명 · 전체 날짜 · 분류 · 설명(있을 때만) · 연결된 링크(있을 때만).
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toParagraphs } from "@/lib/format";
import { formatRoadmapRange, type RoadmapKind } from "@/lib/schemas/roadmap";
import styles from "./records.module.css";

export type RecordItem = {
  id: string;
  term: number;
  start: string;
  end: string | null;
  title: string;
  kind: RoadmapKind;
  major: boolean;
  status: "past" | "upcoming";
  summary: string;
  archiveHref: string | null;
  applyHref: string | null;
};

/** 목록 표시용: 장식 이모지를 뺀 이름(원본 데이터는 그대로, 오른쪽 정보 영역에는 원래 이름). */
const plainTitle = (title: string) => title.replace(/[\p{Extended_Pictographic}️‍]/gu, "").replace(/\s{2,}/g, " ").trim() || title;
/** 이름이 이미 분류를 말하면(예: 이름 '면접' · 분류 '면접') 분류를 한 번 더 적지 않는다. */
const showKind = (it: RecordItem) => !it.title.replace(/\s/g, "").includes(it.kind.replace(/\s/g, ""));

/** 고르기용 묶음: 봉사 · 버킷은 그대로, 나머지(모집 · 면접 · OT · 부서 · 행사 · 이벤트 · 기타)는 '행사'로 */
const GROUPS = ["봉사", "버킷", "행사"] as const;
type Group = (typeof GROUPS)[number];
const groupOf = (it: RecordItem): Group => (it.kind === "봉사" ? "봉사" : it.kind === "버킷" ? "버킷" : "행사");

const fullDate = (it: RecordItem) => `${it.start.slice(0, 4)}. ${formatRoadmapRange(it.start, it.end)}`;

export function RoadmapRecords({ items, defaultTerm, scheduleFailed }: { items: RecordItem[]; defaultTerm: number; scheduleFailed: boolean }) {
  const terms = useMemo(() => [...new Set(items.map((i) => i.term))].sort((a, b) => b - a), [items]);
  const [term, setTerm] = useState(terms.includes(defaultTerm) ? defaultTerm : (terms[0] ?? 0));
  const [selected, setSelected] = useState<string | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const panelRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());

  // 기수 안: 달별로 묶고 날짜순(같은 날은 id순으로 각각 한 조각)
  const months = useMemo(() => {
    const own = items.filter((i) => i.term === term).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
    const out: { ym: string; items: RecordItem[] }[] = [];
    for (const it of own) {
      const ym = it.start.slice(0, 7);
      const last = out.at(-1);
      if (last && last.ym === ym) last.items.push(it);
      else out.push({ ym, items: [it] });
    }
    return out;
  }, [items, term]);
  const current = selected ? items.find((i) => i.id === selected) : undefined;
  const own = useMemo(() => months.flatMap((m) => m.items), [months]);
  const counts = useMemo(() => Object.fromEntries(GROUPS.map((g) => [g, own.filter((it) => groupOf(it) === g).length])) as Record<Group, number>, [own]);

  const close = () => {
    const id = selected;
    setSelected(null);
    if (id) rowRefs.current.get(id)?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 고른 행이 바뀔 때만
  }, [selected]);

  // 좌우 넘기기: 양 끝에 닿았는지(화살표 버튼 끄기 · 가장자리 흐림) + 지금 기수는 가장 최근 달부터
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const update = () => setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    el.scrollLeft = term === defaultTerm ? el.scrollWidth : 0;
    update();
    el.addEventListener("scroll", update, { passive: true });
    // 정보 영역이 열리고 닫히거나 창 크기가 바뀌면 보이는 폭이 달라진다(넘긴 자리는 그대로 둔다)
    const ro = "ResizeObserver" in window ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, [term, defaultTerm, months.length]);
  // 조각을 골라 정보 영역이 열리면 달 칸이 좁아진다 → 고른 조각의 달이 잘리지 않게 옆으로 맞춘다
  useEffect(() => {
    if (!selected) return;
    const frame = requestAnimationFrame(() => {
      const el = listRef.current;
      const col = rowRefs.current.get(selected)?.closest("section");
      if (!el || !col) return;
      const a = el.getBoundingClientRect();
      const b = col.getBoundingClientRect();
      if (b.right > a.right) el.scrollLeft += b.right - a.right;
      else if (b.left < a.left) el.scrollLeft -= a.left - b.left;
    });
    return () => cancelAnimationFrame(frame);
  }, [selected]);
  const slide = (dir: 1 | -1) => {
    const el = listRef.current;
    if (!el) return;
    const step = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 240;
    el.scrollBy({ left: dir * (step + 10) * Math.max(1, Math.floor(el.clientWidth / (step + 10))), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const canSlide = !(edge.start && edge.end);

  return (
    <section id="records" className={styles.records} aria-labelledby="records-title" data-open={current ? "" : undefined}>
      <header className={styles.head}>
        {/* 제목은 위 머리 띠('하이하이 로드맵')와 겹쳐서 화면 낭독기에만 */}
        <h2 id="records-title" className={styles.srOnly}>
          기수별 활동 기록
        </h2>
        <div className={styles.tabs} role="tablist" aria-label="기수">
          {terms.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === term}
              aria-controls="records-list"
              className={styles.tab}
              onClick={() => {
                setTerm(t);
                setSelected(null);
                setGroup(null);
              }}
            >
              {t}기
            </button>
          ))}
        </div>
        {scheduleFailed && <p className={styles.note}>신청 사이트 일정을 불러오지 못해 지난 기록만 보여요.</p>}
        {own.length > 0 && (
          <div className={styles.sum}>
            <p className={styles.sumText}>
              {term}기는 {term === defaultTerm ? "지금까지 " : ""}
              <em>활동 {own.length}개</em>를 함께했어요
            </p>
            <div className={styles.tools}>
              <div className={styles.filters} role="group" aria-label="종류 고르기">
                {GROUPS.filter((g) => counts[g] > 0).map((g) => (
                  <button key={g} type="button" className={styles.filter} aria-pressed={group === g} onClick={() => setGroup((v) => (v === g ? null : g))}>
                    <span className={styles.dot} data-group={g} aria-hidden />
                    {g}
                    <span className={styles.filterCount}>{counts[g]}</span>
                  </button>
                ))}
              </div>
              {canSlide && (
                <div className={styles.arrows}>
                  <button type="button" className={styles.arrow} onClick={() => slide(-1)} disabled={edge.start} aria-label="이전 달 보기">
                    <svg viewBox="0 0 20 20" aria-hidden>
                      <path d="M12 4.5 6.5 10l5.5 5.5" />
                    </svg>
                  </button>
                  <button type="button" className={styles.arrow} onClick={() => slide(1)} disabled={edge.end} aria-label="다음 달 보기">
                    <svg viewBox="0 0 20 20" aria-hidden>
                      <path d="m8 4.5 5.5 5.5L8 15.5" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <div className={styles.body}>
        <div className={styles.scroller} data-start={edge.start || undefined} data-end={edge.end || undefined}>
          {/* 좌우로 넘기는 달 칸. 키보드로도 넘길 수 있게 초점을 받는다 */}
          <div ref={listRef} id="records-list" role="tabpanel" aria-label={`${term}기 활동, 좌우로 넘겨 보세요`} className={styles.list} tabIndex={0}>
            {months.map((m) => (
              <section key={m.ym} className={styles.month} aria-label={`${m.ym.slice(0, 4)}년 ${Number(m.ym.slice(5, 7))}월`}>
                <h3 className={styles.monthName}>
                  <b>{Number(m.ym.slice(5, 7))}월</b>
                  <span>
                    {m.ym.slice(0, 4)} · {m.items.length}개
                  </span>
                </h3>
                <ul className={styles.rows}>
                  {m.items.map((it) => {
                    const g = groupOf(it);
                    return (
                      <li key={it.id}>
                        <button
                          type="button"
                          ref={(el) => {
                            if (el) rowRefs.current.set(it.id, el);
                            else rowRefs.current.delete(it.id);
                          }}
                          className={styles.row}
                          data-major={it.major || undefined}
                          data-upcoming={it.status === "upcoming" || undefined}
                          data-dim={(group !== null && group !== g) || undefined}
                          aria-pressed={selected === it.id}
                          aria-controls="record-info"
                          title={plainTitle(it.title)}
                          onClick={() => setSelected((v) => (v === it.id ? null : it.id))}
                        >
                          {/* 한 줄 조각(D-05 2차): 종류 점 · 날짜 · 이름(길면 …, 전체 이름은 누르면 정보 영역에) · 예정 */}
                          <span className={styles.dot} data-group={g} aria-hidden />
                          <span className={styles.date}>{formatRoadmapRange(it.start, it.end)}</span>
                          {/* 주요 행사는 굵은 글씨로만 구분(글자 표시는 정보 영역에) */}
                          <span className={styles.name}>
                            {plainTitle(it.title)}
                            {/* 이름이 이미 분류를 말하면 분류를 한 번 더 읽지 않는다(화면에는 점으로만) */}
                            {showKind(it) && <span className={styles.srOnly}> ({it.kind})</span>}
                          </span>
                          {it.status === "upcoming" && <span className={styles.upcoming}>예정</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>

        {current && (
          <aside ref={panelRef} id="record-info" className={styles.info} aria-label={`${current.title} 정보`}>
            <div className={styles.infoHead}>
              <p className={styles.infoMeta}>
                {current.term}기 · {current.kind}
                {current.major && " · 주요 행사"}
                {current.status === "upcoming" && " · 예정"}
              </p>
              <button type="button" className={styles.close} onClick={close}>
                닫기
              </button>
            </div>
            <h3 className={styles.infoTitle}>{current.title}</h3>
            <p className={styles.infoDate}>{fullDate(current)}</p>
            {current.summary && (
              <div className={styles.infoText}>
                {toParagraphs(current.summary).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}
            {(current.archiveHref || (current.status === "upcoming" && current.applyHref)) && (
              <p className={styles.infoActions}>
                {current.archiveHref && <Link href={current.archiveHref}>자세히 보기</Link>}
                {current.status === "upcoming" && current.applyHref && (
                  <a href={current.applyHref} target="_blank" rel="noopener noreferrer">
                    신청 사이트에서 보기
                  </a>
                )}
              </p>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}

"use client";
// SCR-P05 전체 활동 기록 (FN-P12, 2026-11-10): 기수 탭 → 월별로 묶은 세로 목록(날짜 / 활동명 / 분류).
// 카드 박스 없이 여백과 얇은 가로선. 주요 행사는 굵게(2026-11-15: 반복되는 '주요 행사' · 이름과 같은 분류 표시는 뺌). 사진은 쓰지 않는다.
// 행을 고르면 데스크톱은 오른쪽, 휴대폰은 아래 정보 영역에 활동명 · 전체 날짜 · 분류 · 설명(있을 때만) · 연결된 링크(있을 때만).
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
const plainTitle = (title: string) => title.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s{2,}/g, " ").trim() || title;
/** 이름이 이미 분류를 말하면(예: 이름 '면접' · 분류 '면접') 분류를 한 번 더 적지 않는다. */
const showKind = (it: RecordItem) => !it.title.replace(/\s/g, "").includes(it.kind.replace(/\s/g, ""));

const fullDate = (it: RecordItem) => `${it.start.slice(0, 4)}. ${formatRoadmapRange(it.start, it.end)}`;

export function RoadmapRecords({ items, defaultTerm, scheduleFailed }: { items: RecordItem[]; defaultTerm: number; scheduleFailed: boolean }) {
  const terms = useMemo(() => [...new Set(items.map((i) => i.term))].sort((a, b) => b - a), [items]);
  const [term, setTerm] = useState(terms.includes(defaultTerm) ? defaultTerm : (terms[0] ?? 0));
  const [selected, setSelected] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());

  // 기수 안: 달별로 묶고 날짜순(같은 날은 id순으로 각각 한 행)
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
              }}
            >
              {t}기
            </button>
          ))}
        </div>
        {scheduleFailed && <p className={styles.note}>신청 사이트 일정을 불러오지 못해 지난 기록만 보여요.</p>}
      </header>

      <div className={styles.body}>
        <div id="records-list" role="tabpanel" aria-label={`${term}기 활동`} className={styles.list}>
          {months.map((m) => (
            <section key={m.ym} className={styles.month} aria-label={`${m.ym.slice(0, 4)}년 ${Number(m.ym.slice(5, 7))}월`}>
              <h3 className={styles.monthName}>
                <b>{Number(m.ym.slice(5, 7))}월</b>
                <span>{m.ym.slice(0, 4)}</span>
              </h3>
              <ul className={styles.rows}>
                {m.items.map((it) => (
                  <li key={it.id}>
                    <button
                      type="button"
                      ref={(el) => {
                        if (el) rowRefs.current.set(it.id, el);
                        else rowRefs.current.delete(it.id);
                      }}
                      className={styles.row}
                      data-major={it.major || undefined}
                      aria-pressed={selected === it.id}
                      aria-controls="record-info"
                      onClick={() => setSelected((v) => (v === it.id ? null : it.id))}
                    >
                      <span className={styles.date}>{formatRoadmapRange(it.start, it.end)}</span>
                      {/* 주요 행사는 굵은 글씨로만 구분(글자 표시는 오른쪽 정보 영역에) */}
                      <span className={styles.name}>{plainTitle(it.title)}</span>
                      <span className={styles.kind}>
                        {showKind(it) && it.kind}
                        {it.status === "upcoming" && <span className={styles.upcoming}>예정</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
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

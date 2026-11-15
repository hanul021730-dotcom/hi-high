"use client";
// SCR-P06 캘린더 달력 (FN-P12) — D-06(2026-11-16) 넓은 칸 달력.
// 표 테두리 대신 칸마다 둥근 조각. 활동은 종류 점 + 이름(휴대폰은 점만), 오늘은 숫자에 짙은 동그라미, 다가오는 활동이 있는 날은 연두 칸.
// 활동 있는 날을 누르면 그 칸 아래에 말풍선(휴대폰은 아래에서 올라오는 판): 날짜 · 활동명 · 시간 · 장소 · 분류 · 모집 상태 · [신청 사이트에서 보기].
// 예전 달력 아래 "이달의 활동" 목록이 하던 일을 이 말풍선이 맡는다(목록은 없앰).
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { parseDate, weekdayOf } from "@/lib/format";
import type { ScheduleItem } from "@/lib/schemas/schedule";
import styles from "./month-calendar.module.css";

type Props = { month: string; today: string; items: ScheduleItem[]; failed: boolean; applyUrl: string; prevHref: string; nextHref: string };

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const MAX_IN_CELL = 3;
/** 칸 안 표시용: 장식 이모지를 뺀 이름(말풍선에는 원래 이름) */
const plainTitle = (title: string) => title.replace(/[\p{Extended_Pictographic}️‍]/gu, "").replace(/\s{2,}/g, " ").trim() || title;
/** 종류 점: 봉사 = 짙은 점, 버킷 = 연두 점, 그 밖 = 빈 고리 (로드맵 D-05와 같은 표식) */
const groupOf = (s: ScheduleItem) => (s.kind === "봉사" ? "봉사" : s.kind === "버킷" ? "버킷" : "행사");

export function MonthCalendar({ month, today, items, failed, applyUrl, prevHref, nextHref }: Props) {
  const [year, monthNumber] = month.split("-").map(Number) as [number, number];
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  // 마지막 주의 남는 칸도 그려 격자가 끊기지 않게 한다
  const trailing = (7 - ((firstDay + days) % 7)) % 7;

  const [selected, setSelected] = useState<string | null>(null);
  const [pos, setPos] = useState({ left: 0, top: 0, arrow: 0, above: false });
  const wrapRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef(new Map<string, HTMLButtonElement>());

  const close = (refocus = true) => {
    const date = selected;
    setSelected(null);
    if (refocus && date) cellRefs.current.get(date)?.focus({ preventScroll: true });
  };
  const open = (date: string, el: HTMLButtonElement, events: number) => {
    if (selected === date) return close(false);
    const wrap = wrapRef.current;
    if (wrap) {
      const a = wrap.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      const width = Math.min(340, a.width);
      const center = b.left - a.left + b.width / 2;
      const left = Math.min(Math.max(0, center - width / 2), a.width - width);
      // 아래에 자리가 모자라면(화면 아래쪽 줄) 칸 위로 띄운다. 높이는 활동 수로 어림한다
      const need = 150 + events * 96;
      const above = b.bottom + need > window.innerHeight && b.top - need > 0;
      setPos({ left, top: above ? b.top - a.top - 10 : b.bottom - a.top + 10, arrow: Math.min(Math.max(18, center - left), width - 18), above });
    }
    setSelected(date);
  };

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || [...cellRefs.current.values()].some((el) => el.contains(t))) return;
      close(false);
    };
    const onResize = () => close(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onResize);
    popRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 고른 날짜가 바뀔 때만
  }, [selected]);

  const picked = selected ? items.filter((s) => s.date === selected) : [];
  const pickedDate = selected ? parseDate(selected) : null;

  return (
    <div className={styles.cal}>
      <div className={styles.head}>
        <h2 className={styles.title}>
          {year}년 {monthNumber}월
        </h2>
        <div className={styles.nav}>
          <Link href={prevHref} aria-label="이전 달">
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="M12 4.5 6.5 10l5.5 5.5" />
            </svg>
          </Link>
          <Link href={nextHref} aria-label="다음 달">
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="m8 4.5 5.5 5.5L8 15.5" />
            </svg>
          </Link>
        </div>
      </div>

      <div ref={wrapRef} className={styles.wrap}>
        <div className={styles.weekdays} aria-hidden>
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className={styles.grid}>
          {Array.from({ length: firstDay }, (_, i) => (
            <div key={`blank-${i}`} className={styles.blank} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day = i + 1;
            const date = `${month}-${String(day).padStart(2, "0")}`;
            const events = items.filter((s) => s.date === date);
            const isToday = date === today;
            const number = (
              <span className={styles.number}>
                {day}
                {isToday && <span className={styles.srOnly}> (오늘)</span>}
              </span>
            );
            if (events.length === 0) {
              return (
                <div key={date} className={styles.cell} data-today={isToday || undefined} aria-current={isToday ? "date" : undefined}>
                  {number}
                </div>
              );
            }
            return (
              <button
                key={date}
                type="button"
                ref={(el) => {
                  if (el) cellRefs.current.set(date, el);
                  else cellRefs.current.delete(date);
                }}
                className={styles.cell}
                data-has=""
                data-soon={date >= today || undefined}
                data-today={isToday || undefined}
                aria-current={isToday ? "date" : undefined}
                aria-expanded={selected === date}
                aria-controls="calendar-day-info"
                aria-label={`${monthNumber}월 ${day}일 ${weekdayOf(date)}요일${isToday ? " (오늘)" : ""}, 활동 ${events.length}개: ${events.map((s) => plainTitle(s.title)).join(", ")}`}
                onClick={(e) => open(date, e.currentTarget, events.length)}
              >
                {number}
                <span className={styles.events}>
                  {events.slice(0, MAX_IN_CELL).map((s) => (
                    <span key={s.id} className={styles.event}>
                      <span className={styles.dot} data-group={groupOf(s)} />
                      <span className={styles.eventName}>{plainTitle(s.title)}</span>
                    </span>
                  ))}
                  {events.length > MAX_IN_CELL && <span className={styles.more}>+{events.length - MAX_IN_CELL}개</span>}
                </span>
              </button>
            );
          })}
          {Array.from({ length: trailing }, (_, i) => (
            <div key={`tail-${i}`} className={styles.blank} />
          ))}
        </div>

        {selected && pickedDate && (
          <div
            ref={popRef}
            id="calendar-day-info"
            role="dialog"
            aria-label={`${pickedDate.m}월 ${pickedDate.d}일 활동`}
            tabIndex={-1}
            className={styles.pop}
            data-above={pos.above || undefined}
            style={{ "--left": `${pos.left}px`, "--top": `${pos.top}px`, "--arrow": `${pos.arrow}px` } as React.CSSProperties}
          >
            <div className={styles.popHead}>
              <p className={styles.popDate}>
                {pickedDate.m}월 {pickedDate.d}일 {weekdayOf(selected)}요일
              </p>
              <button type="button" className={styles.close} onClick={() => close()}>
                닫기
              </button>
            </div>
            <ul className={styles.popList}>
              {picked.map((s) => (
                <li key={s.id}>
                  <b className={styles.popTitle}>{s.title}</b>
                  <p className={styles.popMeta}>
                    <span>{s.startTime ?? "시간 미정"}</span>
                    <span>{s.place ?? "장소 미정"}</span>
                  </p>
                  <p className={styles.popTags}>
                    <span className={styles.tag}>
                      <span className={styles.dot} data-group={groupOf(s)} aria-hidden />
                      {s.kind}
                    </span>
                    {s.unlisted && <span className={styles.tag}>공개 전</span>}
                    {s.recruiting !== null && (
                      <span className={styles.tag} data-open={s.recruiting || undefined}>
                        {s.recruiting ? "모집 중" : "마감"}
                      </span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
            {/* 공개 전 활동은 신청 사이트에 아직 없어서 링크를 두지 않는다 (BL-53) */}
            {picked.some((s) => !s.unlisted) && (
              <a className={styles.cta} href={applyUrl} target="_blank" rel="noopener noreferrer">
                신청 사이트에서 보기
              </a>
            )}
          </div>
        )}
      </div>
      {!failed && items.length === 0 && <p className={styles.empty}>이달에 등록된 일정이 없어요. 다른 달을 확인하거나 다음 활동을 기다려 주세요.</p>}
    </div>
  );
}

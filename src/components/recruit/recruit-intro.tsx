"use client";
// SCR-P07 ② 모집 안내문 (FN-P15, 2026-11-11): 작은 '이런 분을 찾아요' 아래, 운영진이 한 줄에 하나씩 쓴 문장을 크게 가운데 정렬.
// 문장 첫머리에 글자 한 자 크기의 초록 선 아이콘(끝이 둥근 선, 배지 · 카드 없음). 아이콘은 문장 내용으로 고르고(봉사 · 친구 · 요일),
// 맞는 게 없으면 순서대로. 아이콘은 첫 단어와 붙여 아이콘만 한 줄에 남지 않게 한다.
// 문장 안의 ` / `는 휴대폰에서 줄을 나눌 자리(의미 단위). 없으면 그 문장 안에서 고르게 나눈다.
// 아래에서 화면에 들어올 때 문장이 10px 올라오며 나타난다(한 번만). 처음부터 보이거나 모션 줄이기면 그대로.
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./recruit-intro.module.css";

type IconKind = "care" | "talk" | "calendar";

const ICONS: Record<IconKind, ReactNode> = {
  // 손바닥 위 하트
  care: (
    <>
      <path d="M13 11.6c-2-1.3-4-2.9-4-4.9 0-1.4 1-2.4 2.2-2.4.8 0 1.4.4 1.8 1 .4-.6 1-1 1.8-1 1.2 0 2.2 1 2.2 2.4 0 2-2 3.6-4 4.9Z" />
      <path d="M2.5 14v7.5" />
      <path d="M2.5 15h3c.7 0 1.3.2 1.9.6l1.3.9h4a1.3 1.3 0 0 1 0 2.6H9" />
      <path d="M12.7 19.1l5.2-2.4a1.4 1.4 0 0 1 1.6 2.2l-3.8 2.6c-.6.4-1.3.6-2 .6H2.5" />
    </>
  ),
  // 겹친 말풍선 두 개
  talk: (
    <>
      <path d="M4 5.5h9.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H8.5L5.5 16v-2.5H4A1.5 1.5 0 0 1 2.5 12V7A1.5 1.5 0 0 1 4 5.5Z" />
      <path d="M17.5 9h2.5a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 1-1.5 1.5h-1.5V19l-3-2.5h-3.5A1.5 1.5 0 0 1 10.5 15" />
    </>
  ),
  // 체크 표시가 있는 달력
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <path d="m9 14.6 2 2 4-4" />
    </>
  ),
};
const ORDER: IconKind[] = ["care", "talk", "calendar"];

function iconFor(text: string, index: number): IconKind {
  if (/봉사|버킷|나눔/.test(text)) return "care";
  if (/친구|학교|어울|만나|대화/.test(text)) return "talk";
  if (/[월화수목금토일]요일|[금토일][·・,]|주말|일정|자주/.test(text)) return "calendar";
  return ORDER[index % ORDER.length]!;
}

/** 한 문장. segments = ` / `로 나눈 의미 단위. 각 단위는 통째로 줄을 바꾼다(단위가 화면보다 길 때만 안에서 나뉨). */
function Sentence({ segments, index }: { segments: string[]; index: number }) {
  const kind = iconFor(segments.join(" "), index);
  const [first = "", ...rest] = segments;
  // 아이콘 + 첫 단어는 떨어지지 않게
  const space = first.indexOf(" ");
  const head = space < 0 ? first : first.slice(0, space);
  const tail = space < 0 ? "" : first.slice(space);
  return (
    <p style={{ "--i": index } as React.CSSProperties}>
      <span className={styles.unit}>
        <span className={styles.lead}>
          <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden focusable="false">
            {ICONS[kind]}
          </svg>
          {head}
        </span>
        {tail}
      </span>
      {rest.map((s, i) => (
        <Fragment key={i}>
          {" "}
          <span className={styles.unit}>{s}</span>
        </Fragment>
      ))}
    </p>
  );
}

export function RecruitIntro({ sentences }: { sentences: string[][] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "hidden" | "shown">("static");

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return; // 이미 보이는 자리: 그대로
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState("shown");
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const frame = requestAnimationFrame(() => {
      setState("hidden");
      observer.observe(el);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <section ref={ref} className={styles.intro} data-reveal={state} aria-labelledby="recruit-intro-title">
      <h2 id="recruit-intro-title" className={styles.eyebrow}>
        이런 분을 찾아요
      </h2>
      <div className={styles.list}>
        {sentences.map((segments, i) => (
          <Sentence key={i} segments={segments} index={i} />
        ))}
      </div>
    </section>
  );
}

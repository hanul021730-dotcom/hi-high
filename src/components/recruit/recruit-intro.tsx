"use client";
// SCR-P07 ② 모집 안내문 '주말 초대장' (FN-P15, 2026-11-11): 아이보리 바탕 왼쪽 정렬(첫 화면 '지원하기' · 아래 '모집 일정'과 같은 기준선).
// 큰 짙은 초록 제목 + 첫 줄 아래 짧은 연두 손그림 밑줄 + 편한 두께의 본문. 제목 · 본문은 사이트 설정(recruit_title · recruit_text).
// 비어 있는 쪽은 그리지 않고, 둘 다 비면 영역 자체가 없다. RecruitIntroView는 운영진 설정 미리보기도 같이 쓴다.
// 공개 페이지에서는 아래에서 화면에 들어올 때 10px 올라오며 나타난다(한 번만, 처음부터 보이거나 모션 줄이기면 그대로).
import { useEffect, useRef, useState } from "react";
import { bodyParagraphs, titleLines } from "@/lib/recruit-intro";
import styles from "./recruit-intro.module.css";

/** 손그림 밑줄: 살짝 휘고 끝이 둥근 선. 첫 줄 너비를 따라 늘어난다. */
function Scribble() {
  return (
    <svg className={styles.scribble} viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden focusable="false">
      <path d="M3 10.5C38 6.5 80 4.8 122 5.6c26 .5 50 2.2 74 4.6" />
      <path d="M22 13.2c36-2.6 78-3.3 118-2" />
    </svg>
  );
}

export function RecruitIntroView({ title, body, headingId }: { title: string; body: string; headingId?: string }) {
  const lines = titleLines(title);
  const paragraphs = bodyParagraphs(body);
  if (lines.length === 0 && paragraphs.length === 0) return null;
  const [first, ...rest] = lines;
  return (
    <div className={styles.view}>
      {first && (
        <h2 id={headingId} className={styles.title}>
          <span className={styles.firstLine}>
            {first}
            <Scribble />
          </span>
          {rest.map((line, i) => (
            <span key={i} className={styles.line}>
              {line}
            </span>
          ))}
        </h2>
      )}
      {paragraphs.length > 0 && (
        <div className={styles.body}>
          {paragraphs.map((p, i) => (
            <p key={i}>
              {p.map((line, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {line}
                </span>
              ))}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function RecruitIntro({ title, body }: { title: string; body: string }) {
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

  if (titleLines(title).length === 0 && bodyParagraphs(body).length === 0) return null;
  return (
    <section ref={ref} className={styles.intro} data-reveal={state} aria-labelledby={titleLines(title).length ? "recruit-intro-title" : undefined} aria-label={titleLines(title).length ? undefined : "모집 안내"}>
      <RecruitIntroView title={title} body={body} headingId="recruit-intro-title" />
    </section>
  );
}

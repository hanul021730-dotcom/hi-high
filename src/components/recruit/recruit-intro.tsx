"use client";
// SCR-P07 ② 모집 안내문 (FN-P15, 2026-11-11): 사진 아래 아이보리 바탕 한가운데에 큰 굵은 글씨. 아이콘 · 박스 없이 글자와 여백만.
// 운영진이 쓴 줄바꿈은 줄바꿈으로, 빈 줄은 문단으로. 아래에서 화면에 들어올 때 문단이 10px 올라오며 나타난다(한 번만).
// 처음부터 화면 안에 있거나 모션 줄이기 설정이면 숨기지 않는다. 스크립트가 늦어도 글이 안 보이는 일은 없다(숨김은 JS가 붙일 때만).
import { useEffect, useRef, useState } from "react";
import styles from "./recruit-intro.module.css";

export function RecruitIntro({ paragraphs }: { paragraphs: string[][] }) {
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
    // 숨김과 관찰 시작을 같은 프레임에(첫 그림 뒤)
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
    <div ref={ref} className={styles.intro} data-reveal={state}>
      {paragraphs.map((lines, i) => (
        <p key={i} style={{ "--i": i } as React.CSSProperties}>
          {lines.map((line, j) => (
            // 줄마다 블록: 화면이 좁아 한 줄이 넘치면 그 줄 안에서만 고르게 나눈다(한 단어만 남는 줄 방지)
            <span key={j} className={styles.line}>
              {line}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}

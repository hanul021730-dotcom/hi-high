"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const letters = ["H", "I", "-", "H", "I", "G", "H"];

export function EntranceIntro() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!visible) {
      const url = new URL(window.location.href);
      url.searchParams.delete("intro");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(false);
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => setVisible(false), 3400);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!visible) return null;

  return <div className="entrance-intro" role="dialog" aria-modal="true" aria-label="하이하이 소개 애니메이션" onAnimationEnd={(event) => {
    if (event.target === event.currentTarget && event.animationName === "introFadeOut") setVisible(false);
  }}>
    <div className="entrance-orbit entrance-orbit-one" aria-hidden />
    <div className="entrance-orbit entrance-orbit-two" aria-hidden />
    <div className="entrance-topline"><span className="entrance-topmark" aria-hidden>✳</span><span>VOLUNTEER CLUB · HI-HIGH</span></div>
    <button type="button" className="entrance-skip" onClick={() => setVisible(false)}>건너뛰기 <span aria-hidden>↗</span></button>
    <div className="entrance-center">
      <p className="entrance-kicker">작은 마음이 모여 더 큰 변화를</p>
      <div className="entrance-word" role="img" aria-label="HI-HIGH">
        {letters.map((letter, index) => <span key={index} className="entrance-letter" style={{ animationDelay: `${0.18 + index * 0.11}s` }} aria-hidden>{letter}</span>)}
      </div>
      <div className="entrance-palm" aria-hidden><Image src="/images/hihigh-hand-logo.png" alt="" width={100} height={100} priority /></div>
      <p className="entrance-subtitle">서로의 하루에 좋은 일을 더해요.</p>
    </div>
    <div className="entrance-bottom"><span>TOGETHER, WE GO HIGHER</span><span>01 / 01</span></div>
    <div className="entrance-progress" aria-hidden><span/></div>
  </div>;
}

"use client";
// SCR-A06 정산 장부 프로그램 크게 보기 (BL-55): [크게 보기]를 누르면 프로그램이 화면 전체를 채우고, [작게 보기] · Esc로 돌아온다.
// BL-83(폰): 700px 이하에서는 프로그램 틀을 숨기고 [프로그램 열기] 버튼만 보인다 — 누르면 화면 전체, [닫기]로 돌아온다(CSS .ledger-frame).
// 같은 iframe을 그대로 키우므로 입력하던 내용이 끊기지 않는다. 스크립트가 없어도 기본 크기 iframe과 [새 창에서 열기]는 동작한다.
import { useEffect, useState } from "react";

export function LedgerFrame({ src, title }: { src: string; title: string }) {
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (!full) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);

  return (
    <div className="ledger-frame" data-full={full ? "" : undefined}>
      <div className="ledger-bar">
        <span>{title}</span>
        <span className="ledger-bar-actions">
          <a className="button ledger-popout" href={src} target="_blank" rel="noopener noreferrer">
            새 창에서 열기
          </a>
          <button type="button" className="button button-dark" onClick={() => setFull((v) => !v)} aria-pressed={full}>
            {/* BL-83: 폰에서는 틀 안에 작게 넣지 않고 [프로그램 열기]로 화면 전체에 띄운다 */}
            <span className="only-desk">{full ? "작게 보기" : "크게 보기"}</span>
            <span className="only-phone">{full ? "닫기" : "프로그램 열기"}</span>
          </button>
        </span>
      </div>
      <iframe src={src} title={title} loading="lazy" />
    </div>
  );
}

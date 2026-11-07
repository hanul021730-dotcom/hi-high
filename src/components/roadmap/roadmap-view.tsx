"use client";
// SCR-P05 로드맵 (FN-P12, FN-P12a): 요약 '하이하이의 1년' → '전체 활동 기록 보기'를 눌렀을 때만 전체 기록(오로라 우주).
// 전체 기록에서 나가면 보던 요약 자리 · 버튼으로 돌아온다(스크롤 위치는 그대로).
import { useEffect, useRef, useState } from "react";
import type { Semester } from "@/lib/semester";
import type { StarMap } from "@/lib/star-map";
import { RoadmapCosmos, type CosmosStar } from "./cosmos";
import { YearSummary } from "./year-summary";

export function RoadmapView({ map, semesters, scheduleFailed }: { map: StarMap<CosmosStar>; semesters: Semester[]; scheduleFailed: boolean }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
      button.current?.focus({ preventScroll: true });
    };
  }, [open]);
  return (
    <>
      <YearSummary
        semesters={semesters}
        onEnter={() => setOpen(true)}
        enterRef={(el) => {
          button.current = el;
        }}
      />
      {open && <RoadmapCosmos map={map} scheduleFailed={scheduleFailed} onExit={() => setOpen(false)} />}
    </>
  );
}

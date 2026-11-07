// SCR-P05 로드맵 요약 '하이하이의 1년' (FN-P12a): 1 · 2학기 주요 활동 이름만 실제 진행 순서대로, 같은 간격으로.
// 메인과 같은 아이보리 · 연두 바탕(오로라 없음). 월 · 날짜 · 세부 활동 · 범례는 두지 않는다. 휴대폰은 세로로.
import type { Semester } from "@/lib/semester";
import styles from "./year-summary.module.css";

const HALF_LABEL = { 1: "1학기", 2: "2학기" } as const;

export function YearSummary({ semesters, onEnter, enterRef }: { semesters: Semester[]; onEnter: () => void; enterRef?: (el: HTMLButtonElement | null) => void }) {
  return (
    <section className={styles.summary} aria-labelledby="year-title">
      <h1 id="year-title" className={styles.title}>
        하이하이의 1년
      </h1>
      <p className={styles.lead}>{semesters.map((s) => `${s.term}기`).join(" · ")} 활동 기록을 기준으로 정리했어요.</p>
      <div className={styles.rows}>
        {semesters.map((s) => (
          <section key={s.half} className={styles.row} aria-label={`${HALF_LABEL[s.half]} 주요 활동`}>
            <h2 className={styles.half}>{HALF_LABEL[s.half]}</h2>
            <ol className={styles.flow} style={{ "--n": s.events.length } as React.CSSProperties}>
              {s.events.map((e) => (
                <li key={e.key}>{e.label}</li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <button type="button" ref={enterRef} className={styles.enter} onClick={onEnter}>
        전체 활동 기록 보기
      </button>
    </section>
  );
}

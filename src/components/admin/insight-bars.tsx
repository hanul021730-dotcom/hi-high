// SCR-A15 인사이트 막대 그래프 (FN-A19). 서버에서 그리는 HTML 막대(클라이언트 JS · 그래프 라이브러리 없음).
// 한 그래프에 한 가지 값만(축 하나). 숫자 라벨은 마지막 막대와 가장 큰 막대에만, 나머지는 막대에 올리면(title) · 아래 표에서 본다.
// 값이 없는 칸(기록 전)은 막대 대신 점선 바닥만 그린다 — 0과 구분.
import { shortNumber } from "@/lib/insights";
import styles from "./insight-bars.module.css";

export type Bar = { key: string; label: string; value: number | null; detail: string };

export function InsightBars({ bars, caption, unit, note }: { bars: Bar[]; caption: string; unit: string; /** 그래프 아래 한 줄 안내(예: 기록 시작 달) */ note?: string }) {
  const values = bars.map((b) => b.value).filter((v): v is number => v !== null);
  const max = Math.max(1, ...values);
  const lastWithValue = [...bars].reverse().find((b) => b.value !== null)?.key;
  const peak = values.length ? bars.find((b) => b.value === Math.max(...values))?.key : undefined;
  return (
    <figure className={styles.chart}>
      <figcaption className={styles.caption}>{caption}</figcaption>
      <div className={styles.plot} role="img" aria-label={`${caption}: ${bars.map((b) => `${b.label} ${b.value === null ? "기록 없음" : `${b.value.toLocaleString("ko-KR")}${unit}`}`).join(", ")}`}>
        {bars.map((b) => {
          const labeled = b.value !== null && (b.key === lastWithValue || b.key === peak);
          return (
            <div key={b.key} className={styles.col} title={b.detail}>
              <div className={styles.track}>
                {b.value === null ? (
                  <span className={styles.empty} />
                ) : (
                  <span className={`${styles.bar} ${b.key === lastWithValue ? styles.current : ""}`} style={{ height: `${Math.max(2, (b.value / max) * 100)}%` }}>
                    {labeled && <span className={styles.value}>{shortNumber(b.value)}</span>}
                  </span>
                )}
              </div>
              <span className={styles.label}>{b.label}</span>
            </div>
          );
        })}
      </div>
      {note && <p className={styles.note}>{note}</p>}
    </figure>
  );
}

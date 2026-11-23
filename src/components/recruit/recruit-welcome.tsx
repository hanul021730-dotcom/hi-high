// SCR-P07 ②-1 이런 분들을 환영해요 (BL-81, 홈 SCR-P01에서 옮김 — 원래 BL-77): 모집 안내 · 일정 바로 아래, 지원 단계 위.
// 지원을 고민하는 사람이 읽는 자리라 모집 페이지에 둔다. 문구는 copy.ts WELCOME. 순서가 없는 목록이라 번호 없이 ul.
import { WELCOME } from "@/lib/copy";
import styles from "./recruit-welcome.module.css";

export function RecruitWelcome() {
  return (
    <section className={styles.welcome} aria-labelledby="recruit-welcome-title">
      <h2 id="recruit-welcome-title" className={styles.title}>
        {WELCOME.title}
      </h2>
      <ul className={styles.list}>
        {WELCOME.items.map((item) => (
          <li key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

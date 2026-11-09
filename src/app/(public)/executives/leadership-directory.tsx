"use client";
// SCR-P09 임원진 (FN-P08, 2026-11-10): 기수 탭 → 조직도. 위 회장단(회장 · 부회장 · 총무 등 공통 임원) → 가는 선 → 부서별 상자.
// 부서와 사람은 Staff 탭 데이터 그대로(없는 부서 · 자리는 만들지 않음). 사진이 없으면 같은 모양의 실루엣.
import { useMemo, useState } from "react";
import styles from "./org.module.css";

export type Executive = {
  id: string;
  name: string;
  role: string;
  dept: string;
  message: string;
  photoFileId: string | null;
  tier: 0 | 1 | 2;
};

export type Generation = { label: string; members: Executive[] };

/** 부서 한 줄 소개(알려진 부서만, 나머지는 이름만) */
const DEPT_INTRO: Record<string, string> = {
  봉사부: "봉사를 기획하고 함께 실천해요",
  문화부: "버킷과 문화 활동을 만들어요",
  홍보부: "하이하이의 활동을 전해요",
};
const DEPT_ORDER = ["봉사부", "문화부", "홍보부"];

function Portrait({ member }: { member: Executive }) {
  return (
    <span className={styles.portrait}>
      {member.photoFileId ? (
        // 운영진 사진(이미지 중계 API, Staff 탭 photo_file_id)
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/img/${member.photoFileId}?w=240`} alt={`${member.name} 사진`} loading="lazy" />
      ) : (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="47" r="22" />
          <path d="M18 120c3-27 21-41 42-41s39 14 42 41z" />
        </svg>
      )}
    </span>
  );
}

function Person({ member }: { member: Executive }) {
  return (
    <li className={styles.person}>
      <Portrait member={member} />
      <p className={styles.role}>{member.role}</p>
      <p className={styles.name}>{member.name}</p>
      {member.message && <p className={styles.message}>{member.message}</p>}
    </li>
  );
}

export function LeadershipDirectory({ generations }: { generations: Generation[] }) {
  const [selected, setSelected] = useState(0);
  const generation = generations[selected];

  const { heads, depts } = useMemo(() => {
    const members = generation?.members ?? [];
    const heads = members.filter((m) => m.tier < 2);
    const byDept = new Map<string, Executive[]>();
    for (const m of members.filter((x) => x.tier === 2)) byDept.set(m.dept, [...(byDept.get(m.dept) ?? []), m]);
    const rank = (d: string) => (DEPT_ORDER.includes(d) ? DEPT_ORDER.indexOf(d) : DEPT_ORDER.length);
    const depts = [...byDept.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
    return { heads, depts };
  }, [generation]);

  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <h1>하이하이를 이끄는 사람들</h1>
        <p>함께 만들고, 함께 움직이는 운영진</p>
      </header>

      {!generation ? (
        <p className={styles.empty}>임원진 정보를 준비 중이에요.</p>
      ) : (
        <>
          <div className={styles.terms} role="tablist" aria-label="기수 고르기">
            {generations.map((item, index) => (
              <button
                key={item.label}
                type="button"
                role="tab"
                id={`term-tab-${index}`}
                aria-controls="term-panel"
                aria-selected={selected === index}
                className={styles.term}
                onClick={() => setSelected(index)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div key={generation.label} id="term-panel" role="tabpanel" aria-labelledby={`term-tab-${selected}`} className={styles.chart} data-depts={depts.length}>
            {heads.length > 0 && (
              <section className={styles.heads} aria-label="회장단">
                <h2>회장단</h2>
                <ul className={styles.people}>
                  {heads.map((m) => (
                    <Person key={m.id} member={m} />
                  ))}
                </ul>
              </section>
            )}
            {depts.length > 0 && (
              <>
                {/* 회장단에서 부서들로 이어지는 선 */}
                <div className={styles.branch} aria-hidden style={{ "--n": depts.length } as React.CSSProperties} />
                <div className={styles.depts} style={{ "--n": depts.length } as React.CSSProperties}>
                  {depts.map(([dept, members]) => (
                    <section key={dept} className={styles.dept} aria-label={dept}>
                      <h2>{dept}</h2>
                      {DEPT_INTRO[dept] && <p className={styles.deptIntro}>{DEPT_INTRO[dept]}</p>}
                      <ul className={styles.people}>
                        {members.map((m) => (
                          <Person key={m.id} member={m} />
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </main>
  );
}

"use client";
// SCR-P09 임원진 (FN-P08, 2026-11-10): 기수 탭 → 2단 조직도. 위 회장단(회장 · 부회장 · 총무, 같은 너비) → 가는 선 → 봉사부 · 문화부 · 홍보부(부장 · 차장).
// 9개 직책 자리는 늘 같은 구조로 두고, 사람은 직책 이름으로 자리에 넣는다(부서 칸이 달라도 '봉사차장'이면 봉사부 차장 자리).
// 등록되지 않은 자리는 기본 프로필 + '미정'(이름을 지어 넣지 않음). 9자리 밖의 직책은 그 부서(없으면 회장단) 끝에 덧붙인다.
import { PageHeader } from "@/components/common";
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

function Portrait({ member }: { member?: Executive }) {
  return (
    <span className={styles.portrait}>
      {member?.photoFileId ? (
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

type Seat = { key: string; role: string; member?: Executive };

function Person({ seat }: { seat: Seat }) {
  const m = seat.member;
  return (
    <li className={styles.person} data-empty={m ? undefined : ""}>
      <Portrait member={m} />
      <p className={styles.role}>{m?.role ?? seat.role}</p>
      <p className={styles.name}>{m ? m.name : "미정"}</p>
      {m?.message && <p className={styles.message}>{m.message}</p>}
    </li>
  );
}

const HEAD_ROLES = ["회장", "부회장", "총무"];
const norm = (r: string) => r.replace(/\s/g, "");
/** 직책 이름 → 9자리 중 하나(회장단 or 부서 · 부장/차장). 모르는 직책은 null */
function seatOf(role: string): { area: string; role: string } | null {
  const r = norm(role);
  if (HEAD_ROLES.includes(r)) return { area: "회장단", role: r };
  const m = /^(봉사|문화|홍보)(?:부)?(부장|차장)$/.exec(r);
  return m ? { area: `${m[1]}부`, role: `${m[1]}${m[2]}` } : null;
}

export function LeadershipDirectory({ generations }: { generations: Generation[] }) {
  const [selected, setSelected] = useState(0);
  const generation = generations[selected];

  const { heads, depts } = useMemo(() => {
    const members = generation?.members ?? [];
    const areas = new Map<string, Seat[]>([
      ["회장단", HEAD_ROLES.map((role) => ({ key: role, role }))],
      ...DEPT_ORDER.map((d): [string, Seat[]] => [d, ["부장", "차장"].map((p) => ({ key: `${d}${p}`, role: `${d.slice(0, 2)}${p}` }))]),
    ]);
    for (const m of members) {
      const at = seatOf(m.role);
      const seats = at ? areas.get(at.area)! : (areas.get(m.dept) ?? areas.get("회장단")!);
      const empty = at && seats.find((x) => x.role === at.role && !x.member);
      if (empty) empty.member = m;
      else seats.push({ key: m.id, role: m.role, member: m }); // 같은 직책이 둘 이상이거나 9자리 밖의 직책
    }
    return { heads: areas.get("회장단")!, depts: DEPT_ORDER.map((d) => [d, areas.get(d)!] as const) };
  }, [generation]);

  return (
    <main>
      <PageHeader eyebrow="People" title="하이하이를 이끄는 사람들" description="함께 만들고, 함께 움직이는 운영진이에요." />
      <div className={styles.page}>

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
                  {heads.map((seat) => (
                    <Person key={seat.key} seat={seat} />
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
                      {/* 세 명인 부서(12기 홍보부)는 한 줄에 셋을 조금 작게 놓아 옆 부서와 높이를 맞춘다 */}
                      <ul className={styles.people} data-count={members.length}>
                        {members.map((seat) => (
                          <Person key={seat.key} seat={seat} />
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
      </div>
    </main>
  );
}

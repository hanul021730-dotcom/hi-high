"use client";
// SCR-P09 역대 임원진: 기수를 고르면 그 기수 임원진이 피라미드로 놓인다.
// 이름표에 마우스를 올리거나(키보드 초점 · 터치는 누르기) 하면 그 자리 위로 사진과 한마디가 떠오른다.
import { useEffect, useState } from "react";
import styles from "./pyramid.module.css";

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

const DEPT_TINT: Record<string, string> = { 봉사부: "volunteer", 문화부: "culture", 홍보부: "promo" };

function Person({ member, open, side, onOpen, onClose }: { member: Executive; open: boolean; side: "left" | "right"; onOpen: () => void; onClose: () => void }) {
  return (
    <li className={styles.node} data-side={side} data-open={open || undefined} data-tint={DEPT_TINT[member.dept] ?? "common"} onMouseEnter={onOpen} onMouseLeave={onClose}>
      <button type="button" className={styles.tag} aria-expanded={open} aria-controls={`person-${member.id}`} onClick={onOpen} onFocus={onOpen} onBlur={onClose}>
        <span className={styles.role}>{member.dept && !member.role.includes(member.dept.slice(0, 2)) ? `${member.dept} ${member.role}` : member.role}</span>
        <span className={styles.name}>{member.name}</span>
      </button>
      <div className={styles.card} id={`person-${member.id}`} role="group" aria-label={`${member.role} ${member.name}`}>
        <div className={styles.portrait}>
          {member.photoFileId ? (
            // 운영진 사진(이미지 중계 API, Staff 탭 photo_file_id). 자르지 않고 원본 비율.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/img/${member.photoFileId}?w=400`} alt={`${member.name} 사진`} loading="lazy" />
          ) : (
            <span className={styles.initial} aria-hidden="true">
              {member.name.slice(0, 1)}
            </span>
          )}
        </div>
        <p className={styles.cardRole}>{member.dept ? `${member.dept} · ${member.role}` : member.role}</p>
        <p className={styles.cardName}>{member.name}</p>
        {member.message && <p className={styles.message}>{member.message}</p>}
      </div>
    </li>
  );
}

export function LeadershipDirectory({ generations }: { generations: Generation[] }) {
  const [selected, setSelected] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const generation = generations[selected];

  // 바깥을 누르면 닫는다(터치 화면)
  useEffect(() => {
    if (!openId) return;
    const close = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(`.${styles.node}`)) setOpenId(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [openId]);

  const tiers = generation ? ([0, 1, 2] as const).map((t) => generation.members.filter((m) => m.tier === t)).filter((row) => row.length > 0) : [];

  return (
    <main className="executives-page">
      <section className="executives-intro">
        <div className="container executives-intro-inner">
          <h1>하이하이를 이어 온 사람들</h1>
          <p className="executives-lead">기수마다 하이하이를 꾸려 온 임원진이에요. 이름에 마우스를 올리거나 누르면 사진과 한마디가 보여요.</p>
        </div>
      </section>

      <section className={`container ${styles.section}`} aria-labelledby="executives-heading">
        <h2 id="executives-heading" className={styles.srOnly}>
          역대 임원진
        </h2>
        {!generation ? (
          <p className="muted">임원진 정보를 준비 중이에요.</p>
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
                  onClick={() => {
                    setSelected(index);
                    setOpenId(null);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div key={generation.label} id="term-panel" role="tabpanel" aria-labelledby={`term-tab-${selected}`} className={styles.pyramid}>
              {tiers.map((row, t) => (
                <ul key={t} className={styles.tier} data-level={t}>
                  {row.map((member, i) => (
                    <Person
                      key={member.id}
                      member={member}
                      // 오른쪽 절반의 이름표는 카드를 왼쪽에 띄워 화면 밖으로 나가지 않게
                      side={row.length > 1 && i >= row.length / 2 ? "left" : "right"}
                      open={openId === member.id} onOpen={() => setOpenId(member.id)} onClose={() => setOpenId((id) => (id === member.id ? null : id))} />
                  ))}
                </ul>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

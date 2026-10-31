"use client";
// SCR-P09 기수 선택 UI (codex/green-brand). 데이터는 서버 페이지가 Staff 탭에서 읽어 props로 준다.

import { useState } from "react";

export type Executive = {
  id: string;
  name: string;
  role: string;
  message: string;
  photoFileId: string | null;
  tone: "lime" | "cream" | "mint";
};

export type Generation = { label: string; members: Executive[] };

function PortraitPlaceholder({ tone }: { tone: Executive["tone"] }) {
  return (
    <div className={`executive-portrait executive-portrait--${tone}`} aria-hidden="true">
      <svg viewBox="0 0 120 120" fill="none" role="presentation">
        <path d="M17 109c2-22 18-35 43-35s41 13 43 35" fill="currentColor" opacity=".55" />
        <path d="M35 108c2-18 10-27 25-27s23 9 25 27" fill="currentColor" opacity=".8" />
        <circle cx="60" cy="48" r="24" fill="currentColor" />
        <path d="M38 40c2-18 14-28 30-26 10 1 17 8 18 21-7-5-12-10-15-16-5 9-17 18-33 21Z" fill="currentColor" opacity=".72" />
      </svg>
    </div>
  );
}

export function LeadershipDirectory({ generations }: { generations: Generation[] }) {
  const [selected, setSelected] = useState(0);
  const generation = generations[selected];

  return (
    <main className="executives-page">
      <section className="executives-intro">
        <div className="container executives-intro-inner">
          <p className="eyebrow">PEOPLE OF HI-HIGH</p>
          <h1>
            하이하이를 이어 온 <em>사람들</em>
          </h1>
          <p className="executives-lead">함께 마음을 모으고, 새로운 활동을 만들어 온 역대 임원진을 소개합니다.</p>
        </div>
      </section>

      <section className="container executives-section" aria-labelledby="executives-heading">
        <div className="executives-section-head">
          <div>
            <p className="eyebrow">OUR PEOPLE</p>
            <h2 id="executives-heading">역대 임원진</h2>
          </div>
        </div>

        {!generation ? (
          <p className="muted">운영진 정보를 준비 중이에요.</p>
        ) : (
          <>
            <div className="executives-selector" aria-label="기수 선택">
              <button className="executives-arrow" type="button" aria-label="다음 기수" disabled={selected === 0} onClick={() => setSelected(selected - 1)}>
                ‹
              </button>
              <div className="executives-tabs" role="tablist" aria-label="역대 임원진 기수">
                {generations.map((item, index) => (
                  <button
                    key={item.label}
                    type="button"
                    role="tab"
                    id={`executives-tab-${index}`}
                    aria-controls="executives-panel"
                    aria-selected={selected === index}
                    className={`executives-tab${selected === index ? " is-selected" : ""}`}
                    onClick={() => setSelected(index)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button className="executives-arrow" type="button" aria-label="이전 기수" disabled={selected === generations.length - 1} onClick={() => setSelected(selected + 1)}>
                ›
              </button>
            </div>

            <div key={generation.label} className="executives-grid" id="executives-panel" role="tabpanel" aria-labelledby={`executives-tab-${selected}`}>
              {generation.members.map((member) => (
                <article className={`executive-card executive-card--${member.tone}`} key={member.id}>
                  {member.photoFileId ? (
                    <div className={`executive-portrait executive-portrait--${member.tone}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로 */}
                      <img src={`/api/img/${member.photoFileId}?w=400`} alt={`${member.name} ${member.role}`} loading="lazy" />
                    </div>
                  ) : (
                    <PortraitPlaceholder tone={member.tone} />
                  )}
                  <span className="executive-role">{member.role}</span>
                  <h3>{member.name}</h3>
                  {member.message && <p>{member.message}</p>}
                  <span className="executive-card-footer">HI-HIGH · {generation.label}</span>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

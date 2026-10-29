"use client";

import { useState } from "react";

type Executive = {
  name: string;
  role: string;
  message: string;
  tone: "lime" | "cream" | "mint";
};

// 실제 임원진 정보와 사진이 준비되면 이 샘플 데이터를 교체합니다.
const generations: { label: string; members: Executive[] }[] = [
  {
    label: "11기",
    members: [
      { name: "김하이", role: "회장", message: "작은 실천을 함께 이어 가는 한 해를 만들어요.", tone: "lime" },
      { name: "이다정", role: "봉사부장", message: "마음이 닿는 봉사를 함께 기획해요.", tone: "cream" },
      { name: "박이음", role: "홍보부장", message: "우리의 따뜻한 순간을 기록하고 전해요.", tone: "mint" },
    ],
  },
  {
    label: "10기",
    members: [
      { name: "최하나", role: "회장", message: "함께하는 즐거움이 오래 남기를 바라요.", tone: "lime" },
      { name: "정온유", role: "문화부장", message: "서로 가까워지는 시간을 만들었어요.", tone: "cream" },
      { name: "한보람", role: "봉사부장", message: "좋은 마음을 행동으로 옮겼어요.", tone: "mint" },
    ],
  },
  {
    label: "9기",
    members: [
      { name: "윤서로", role: "회장", message: "하이하이의 첫 발걸음을 함께했어요.", tone: "lime" },
      { name: "서나눔", role: "봉사부장", message: "우리 동네에 필요한 일을 찾아 나섰어요.", tone: "cream" },
      { name: "오마음", role: "홍보부장", message: "작은 이야기를 모아 크게 전했어요.", tone: "mint" },
    ],
  },
];

function PortraitPlaceholder({ tone }: { tone: Executive["tone"] }) {
  return <div className={`executive-portrait executive-portrait--${tone}`} aria-hidden="true">
    <svg viewBox="0 0 120 120" fill="none" role="presentation">
      <path d="M17 109c2-22 18-35 43-35s41 13 43 35" fill="currentColor" opacity=".55" />
      <path d="M35 108c2-18 10-27 25-27s23 9 25 27" fill="currentColor" opacity=".8" />
      <circle cx="60" cy="48" r="24" fill="currentColor" />
      <path d="M38 40c2-18 14-28 30-26 10 1 17 8 18 21-7-5-12-10-15-16-5 9-17 18-33 21Z" fill="currentColor" opacity=".72" />
    </svg>
  </div>;
}

export function LeadershipDirectory() {
  const [selected, setSelected] = useState(0);
  const generation = generations[selected];

  return <main className="executives-page">
    <section className="executives-intro">
      <div className="container executives-intro-inner">
        <p className="eyebrow">PEOPLE OF HI-HIGH</p>
        <h1>하이하이를 이어 온 <em>사람들</em></h1>
        <p className="executives-lead">함께 마음을 모으고, 새로운 활동을 만들어 온 역대 임원진을 소개합니다.</p>
      </div>
    </section>

    <section className="container executives-section" aria-labelledby="executives-heading">
      <div className="executives-section-head">
        <div><p className="eyebrow">OUR PEOPLE</p><h2 id="executives-heading">역대 임원진</h2></div>
        <p className="executives-sample-note">현재 이름과 소개는 화면 구성을 위한 임시 내용입니다.</p>
      </div>

      <div className="executives-selector" aria-label="기수 선택">
        <button className="executives-arrow" type="button" aria-label="다음 기수" disabled={selected === 0} onClick={() => setSelected(selected - 1)}>‹</button>
        <div className="executives-tabs" role="tablist" aria-label="역대 임원진 기수">
          {generations.map((item, index) => <button key={item.label} type="button" role="tab" id={`executives-tab-${index}`} aria-controls="executives-panel" aria-selected={selected === index} className={`executives-tab${selected === index ? " is-selected" : ""}`} onClick={() => setSelected(index)}>{item.label}</button>)}
        </div>
        <button className="executives-arrow" type="button" aria-label="이전 기수" disabled={selected === generations.length - 1} onClick={() => setSelected(selected + 1)}>›</button>
      </div>

      <div key={generation.label} className="executives-grid" id="executives-panel" role="tabpanel" aria-labelledby={`executives-tab-${selected}`}>
        {generation.members.map((member) => <article className={`executive-card executive-card--${member.tone}`} key={member.name}>
          <PortraitPlaceholder tone={member.tone} />
          <span className="executive-role">{member.role}</span>
          <h3>{member.name}</h3>
          <p>{member.message}</p>
          <span className="executive-card-footer">HI-HIGH · {generation.label} <span aria-hidden="true">✳</span></span>
        </article>)}
      </div>
    </section>
  </main>;
}

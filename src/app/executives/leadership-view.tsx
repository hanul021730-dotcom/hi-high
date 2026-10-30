"use client";

import { useState } from "react";
import type { StaffMember } from "@/lib/types";

function Portrait({ member, tone }: { member: StaffMember; tone: string }) {
  if (member.imageUrl) return <div className={`executive-portrait executive-portrait--${tone}`}><img src={member.imageUrl} alt={`${member.name} 프로필 사진`}/></div>;
  return <div className={`executive-portrait executive-portrait--${tone}`} aria-hidden="true"><svg viewBox="0 0 120 120" fill="none" role="presentation"><path d="M17 109c2-22 18-35 43-35s41 13 43 35" fill="currentColor" opacity=".55"/><path d="M35 108c2-18 10-27 25-27s23 9 25 27" fill="currentColor" opacity=".8"/><circle cx="60" cy="48" r="24" fill="currentColor"/><path d="M38 40c2-18 14-28 30-26 10 1 17 8 18 21-7-5-12-10-15-16-5 9-17 18-33 21Z" fill="currentColor" opacity=".72"/></svg></div>;
}

export function LeadershipView({ staff, currentTerm }: { staff: StaffMember[]; currentTerm: string }) {
  const terms = [...new Set(staff.map((member) => member.term).filter(Boolean))].sort((a, b) => (Number.parseInt(b, 10) || 0) - (Number.parseInt(a, 10) || 0) || b.localeCompare(a, "ko"));
  const [selected, setSelected] = useState(0);
  const term = terms[selected];
  const members = staff.filter((member) => member.term === term && (term !== currentTerm || member.active));
  const isSample = staff.some((member) => member.id.startsWith("sample-"));
  return <main className="executives-page"><section className="executives-intro"><div className="container executives-intro-inner"><p className="eyebrow">PEOPLE OF HI-HIGH</p><h1>하이하이를 이어 온 <em>사람들</em></h1><p className="executives-lead">함께 마음을 모으고, 새로운 활동을 만들어 온 역대 임원진을 소개합니다.</p></div></section><section className="container executives-section" aria-labelledby="executives-heading"><div className="executives-section-head"><div><p className="eyebrow">OUR PEOPLE</p><h2 id="executives-heading">역대 임원진</h2></div>{isSample && <p className="executives-sample-note">현재 이름과 소개는 화면 구성을 위한 임시 내용입니다.</p>}</div>{terms.length > 0 ? <><div className="executives-selector" aria-label="기수 선택"><button className="executives-arrow" type="button" aria-label="다음 기수" disabled={selected === 0} onClick={() => setSelected(selected - 1)}>‹</button><div className="executives-tabs" role="tablist" aria-label="역대 임원진 기수">{terms.map((item, index) => <button key={item} type="button" role="tab" id={`executives-tab-${index}`} aria-controls="executives-panel" aria-selected={selected === index} className={`executives-tab${selected === index ? " is-selected" : ""}`} onClick={() => setSelected(index)}>{item}</button>)}</div><button className="executives-arrow" type="button" aria-label="이전 기수" disabled={selected === terms.length - 1} onClick={() => setSelected(selected + 1)}>›</button></div><div key={term} className="executives-grid" id="executives-panel" role="tabpanel" aria-labelledby={`executives-tab-${selected}`}>{members.map((member, index) => { const tone = ["lime", "cream", "mint"][index % 3]; return <article className={`executive-card executive-card--${tone}`} key={member.id}><Portrait member={member} tone={tone}/><span className="executive-role">{member.role}</span><h3>{member.name}</h3><p>{member.message}</p><span className="executive-card-footer">HI-HIGH · {term}</span></article>; })}</div></> : <p>등록된 임원진이 없습니다.</p>}</section></main>;
}

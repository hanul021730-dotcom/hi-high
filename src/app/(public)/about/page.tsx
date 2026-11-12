// SCR-P02 동아리 소개 (FN-P07 소개 · 부서, FN-P08 운영진 · 연혁)
import type { Metadata } from "next";
import { DEPT_STORY } from "@/lib/copy";
import Link from "next/link";
import { PageHeader } from "@/components/common";
import { toParagraphs } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getHistory, getStaff } from "@/lib/repo/staff";

export const metadata: Metadata = { title: "동아리 소개", description: "대학생 연합 봉사 동아리 하이하이와 봉사부 · 문화부 · 홍보부를 소개해요." };

export default async function About() {
  const [config, staff, history] = await Promise.all([getSiteConfig(), getStaff(), getHistory()]);
  const paragraphs = toParagraphs(config.about_text);
  const depts = [
    { name: "봉사부", desc: config.dept_volunteer_desc, color: "peach" },
    { name: "문화부", desc: config.dept_culture_desc, color: "lavender" },
    { name: "홍보부", desc: config.dept_promo_desc, color: "mint" },
  ];

  return (
    <main>
      <PageHeader eyebrow="ABOUT US" title={
          <>
            안녕하세요, <span className="nowrap">{config.club_name}</span>입니다.
          </>
        } description={paragraphs[0]} />
      {paragraphs.length > 1 && (
        <section className="container section compact about-text">
          {paragraphs.slice(1).map((p, i) => (
            <p key={i} className="body-large">
              {p}
            </p>
          ))}
        </section>
      )}

      <section className="container section">
        <div className="section-head">
          <div>
            <p className="eyebrow">OUR TEAMS</p>
            <h2>각자의 재능으로 함께해요</h2>
          </div>
          <Link className="text-link" href="/executives">
            {staff.currentTerm ? `${staff.currentTerm}기 운영진 보기` : "역대 임원진 보기"}
          </Link>
        </div>
        <div className="department-grid">
          {depts.map((d, index) => (
            <article key={d.name} className={`department-card ${d.color}`}>
              <span className="department-number">0{index + 1}</span>
              <h3>{d.name}</h3>
              <p>{d.desc}</p>
              {/* 빈 카드 대신 부서가 실제로 하는 일을 보여준다(copy.ts DEPT_STORY) */}
              {DEPT_STORY[d.name as keyof typeof DEPT_STORY] && (
                <ul className="department-highlights" aria-label={`${d.name} 주요 활동`}>
                  {DEPT_STORY[d.name as keyof typeof DEPT_STORY].highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </section>

      {history.length > 0 && (
        <section className="container section compact">
          <div className="section-head">
            <div>
              <p className="eyebrow">HISTORY</p>
              <h2>걸어온 길</h2>
            </div>
          </div>
          <div className="timeline">
            {history.map((h) => (
              <article key={h.id} className="timeline-row">
                <div className="timeline-date">
                  {h.year}
                  {h.month ? `.${String(h.month).padStart(2, "0")}` : ""}
                </div>
                <div>
                  <h3>{h.title}</h3>
                  {h.description && <p>{h.description}</p>}
                </div>
                <span />
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="container section about-contact">
        <div>
          <p className="eyebrow">CONTACT</p>
          <h2>함께하고 싶은 마음이 있나요?</h2>
        </div>
        <a className="button button-dark" href={config.apply_url} target="_blank" rel="noopener noreferrer">
          활동 신청하기
        </a>
      </section>
    </main>
  );
}

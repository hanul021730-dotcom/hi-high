// SCR-P07 모집 · 지원 (FN-P15 · P15a): 상태 뱃지 · 안내문 · 다음 접수 일정(오늘 단계 강조) · 양식 내려받기 · 사이트 안 제출 폼 · 알림 신청 · 문의.
// recruit_on이 아니면 "지금은 모집 기간이 아니에요" + 접수 일정 + 알림 신청만. 알림 신청(접수 일정 미리 받기)은 마감 중에만 보인다. recruit_form_url이 있으면 제출 폼 대신 구글폼 버튼(폴백).
// 정적 페이지(ISR + config · templates 태그). 알림 결과(?alert=)는 components/recruit/alert-status.tsx가 브라우저에서 읽는다.
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/common";
import { RecruitAlertStatus } from "@/components/recruit/alert-status";
import { ApplicationForm } from "@/components/recruit/application-form";
import { todayKST, toParagraphs } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getTemplates } from "@/lib/repo/templates";
import { parseSchedule, scheduleStatus } from "@/lib/schemas/applicant";
import { completeApplicationAction, prepareApplicationAction, subscribeRecruitAlertFormAction } from "./actions";

export const metadata: Metadata = { title: "모집 · 지원" };
// 지원서 접수 뒤 드라이브 복사(after)가 끝날 시간을 준다
export const maxDuration = 60;

/** 양식 링크: Config.recruit_file_url → 없으면 자료함(Templates) 리크루팅 폴더의 '지원서' 양식. */
async function resolveFormFileUrl(configUrl: string): Promise<string> {
  if (configUrl) return configUrl;
  try {
    const templates = await getTemplates();
    const item = templates.find((t) => t.category === "리크루팅" && t.kind !== "form" && t.kind !== "folder" && /지원서/.test(t.title));
    return item?.url ?? "";
  } catch {
    return "";
  }
}

export default async function Recruit() {
  const config = await getSiteConfig();
  const open = config.recruit_on;
  const paragraphs = toParagraphs(config.recruit_text);
  const fileUrl = open ? await resolveFormFileUrl(config.recruit_file_url) : "";
  const termLabel = config.recruit_term ? `${config.recruit_term}기 ` : "";
  const nextNotice = config.recruit_next_notice;
  const today = todayKST();
  const stages = parseSchedule(config.recruit_schedule, today);
  const { currentIndex } = scheduleStatus(stages, today);
  const fallbackForm = Boolean(config.recruit_form_url);

  return (
    <main>
      <PageHeader
        eyebrow="RECRUIT"
        title={open ? `${termLabel}신입 부원 모집` : "지금은 모집 기간이 아니에요"}
        description={open ? (config.recruit_period ? `접수 기간: ${config.recruit_period}` : undefined) : nextNotice || "다음 접수 일정은 인스타그램과 이메일로 먼저 알려드려요."}
      />
      <section className="container section compact recruit">
        <p className="tag-row">
          <span className={open ? "tag tag-green" : "tag tag-gray"}>{open ? "모집 중" : "마감"}</span>
          {open && config.recruit_period && <span className="tag tag-gray">{config.recruit_period}</span>}
        </p>

        {(open || paragraphs.length > 0) && (
          <article className="panel">
            {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p>모집 안내를 준비 중이에요.</p>}
          </article>
        )}

        {stages.length > 0 && (
          <section className="panel recruit-schedule" aria-labelledby="recruit-schedule-title">
            <p className="eyebrow">SCHEDULE</p>
            <h2 id="recruit-schedule-title">다음 접수 일정</h2>
            <ol className="recruit-stages">
              {stages.map((s, i) => (
                <li key={`${s.stage}-${i}`} className={i === currentIndex ? "is-now" : undefined} aria-current={i === currentIndex ? "step" : undefined}>
                  <b>{s.stage}</b>
                  <span>{s.period}</span>
                  {i === currentIndex && <em>진행 중</em>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {open && (
          <section className="panel recruit-howto" aria-labelledby="recruit-download-title">
            <p className="eyebrow">STEP 1</p>
            <h2 id="recruit-download-title">지원서 양식 내려받기</h2>
            {fileUrl ? (
              <>
                <p className="muted">양식을 받아 작성한 뒤 pdf · docx · hwp · hwpx 중 하나로 저장해 주세요(10MB 이하).</p>
                <div className="recruit-actions">
                  <a className="button button-dark" href={fileUrl} target="_blank" rel="noopener noreferrer">
                    지원서 양식 내려받기 ↓
                  </a>
                </div>
              </>
            ) : (
              <p className="muted">양식은 문의 이메일로 요청해 주세요.</p>
            )}
          </section>
        )}

        {open && (
          <section className="panel recruit-apply" aria-labelledby="recruit-apply-title">
            <p className="eyebrow">STEP 2</p>
            <h2 id="recruit-apply-title">작성한 지원서 제출하기</h2>
            {fallbackForm ? (
              <>
                <p className="muted">지금은 구글폼으로 제출을 받고 있어요. 파일 업로드를 위해 구글 로그인이 필요해요.</p>
                <div className="recruit-actions">
                  <a className="button button-dark" href={config.recruit_form_url} target="_blank" rel="noopener noreferrer">
                    구글폼으로 제출하기 ↗
                  </a>
                </div>
              </>
            ) : (
              <>
                <p className="muted">구글 로그인 없이 바로 제출돼요. 제출하면 운영진에게 알림이 가요.</p>
                <ApplicationForm prepare={prepareApplicationAction} complete={completeApplicationAction} contactEmail={config.contact_email} />
              </>
            )}
          </section>
        )}

        {!open && (
          <section className="panel recruit-next" aria-labelledby="recruit-next-title">
            <p className="eyebrow">NEXT</p>
            <h2 id="recruit-next-title">다음 모집</h2>
            <p className="recruit-next-notice">{nextNotice || "아직 정해지지 않았어요. 정해지면 아래 이메일 알림으로 먼저 알려드릴게요."}</p>
            {config.instagram_url && (
              <a className="text-link" href={config.instagram_url} target="_blank" rel="noopener noreferrer">
                인스타그램에서 소식 보기 ↗
              </a>
            )}
          </section>
        )}

        {!open && (
        <section id="recruit-alert" className="panel recruit-alert" aria-labelledby="recruit-alert-title">
          <p className="eyebrow">GET NOTIFIED</p>
          <h2 id="recruit-alert-title">접수 일정 미리 받기</h2>
          <p className="muted">
            이메일을 남기면 지원서 접수가 열릴 때 일정과 지원 방법을 메일로 보내드려요.
            {nextNotice ? ` (${nextNotice})` : ""} 모집 안내에만 쓰고, 그 모집이 끝나면 지워요.
          </p>
          <form action={subscribeRecruitAlertFormAction}>
            <label className="recruit-alert-hp" aria-hidden="true">
              웹사이트
              <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
            </label>
            <label className="recruit-alert-email">
              <span>이메일</span>
              <input type="email" name="email" required maxLength={120} placeholder="you@example.com" autoComplete="email" inputMode="email" />
            </label>
            <button className="button button-dark" type="submit">
              알림 신청
            </button>
          </form>
          <Suspense fallback={null}>
            <RecruitAlertStatus />
          </Suspense>
        </section>
        )}

        {(config.contact_email || config.instagram_url) && (
          <p className="muted recruit-contact">
            문의: {config.contact_email && <a href={`mailto:${config.contact_email}`}>{config.contact_email}</a>}
            {config.contact_email && config.instagram_url && " · "}
            {config.instagram_url && (
              <a href={config.instagram_url} target="_blank" rel="noopener noreferrer">
                인스타그램 ↗
              </a>
            )}
          </p>
        )}
      </section>
    </main>
  );
}

// SCR-P07 모집 · 지원 (FN-P15 · P15a, 2026-11-11 리디자인).
// ① 첫 화면: 실제 활동 사진(운영진이 SCR-A13에서 관리, 6초 크로스페이드) + 왼쪽 짙은 초록 그라데이션 위에 기수 · 접수 기간 · '지원하기'.
//    '지원하기'는 신입 부원 지원서 접수(같은 페이지 아래로 이동). 상단 메뉴의 외부 '활동 신청'과는 다른 버튼이다.
// ② 아이보리 바탕: 안내문 · 모집 일정(데스크톱 한 줄, 휴대폰 세로).
// ③ 접수 영역 하나를 두 단계로: 양식 내려받기 → 작성한 지원서 제출(로그인 없이 S3 직접 업로드, 운영진 알림 그대로).
// 모집이 닫혀 있으면 첫 화면 버튼과 접수 영역이 같은 '마감' 상태를 보여 주고, 알림 신청만 받는다. recruit_form_url이 있으면 제출 폼 대신 구글폼 버튼(폴백).
// 정적 페이지(ISR + config · templates 태그). 알림 결과(?alert=)는 components/recruit/alert-status.tsx가 브라우저에서 읽는다.
import type { Metadata } from "next";
import { Suspense } from "react";
import { RecruitAlertStatus } from "@/components/recruit/alert-status";
import { ApplicationForm } from "@/components/recruit/application-form";
import { HeroSlides, JumpLink } from "@/components/recruit/recruit-hero";
import { todayKST, toParagraphs } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getRecruitHeroSlides } from "@/lib/repo/recruit-hero";
import { getTemplates } from "@/lib/repo/templates";
import { ALLOWED_EXTENSIONS, MAX_FILE_MB, parseSchedule, scheduleStatus } from "@/lib/schemas/applicant";
import { completeApplicationAction, prepareApplicationAction, subscribeRecruitAlertFormAction } from "./actions";
import styles from "./recruit.module.css";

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

const FILE_RULE = `${ALLOWED_EXTENSIONS.join(" · ")} 파일, ${MAX_FILE_MB}MB 이하`;

export default async function Recruit() {
  const [config, slides] = await Promise.all([getSiteConfig(), getRecruitHeroSlides().catch(() => [])]);
  const open = config.recruit_on;
  const paragraphs = toParagraphs(config.recruit_text);
  const fileUrl = open ? await resolveFormFileUrl(config.recruit_file_url) : "";
  const term = config.recruit_term;
  const nextNotice = config.recruit_next_notice;
  const today = todayKST();
  const stages = parseSchedule(config.recruit_schedule, today);
  const { currentIndex } = scheduleStatus(stages, today);
  const fallbackForm = Boolean(config.recruit_form_url);

  return (
    <main className={styles.page}>
      {/* ① 첫 화면 */}
      <section className={styles.hero} aria-labelledby="recruit-title" data-photos={slides.length > 0 || undefined}>
        <HeroSlides slides={slides} className={styles.slides} imageClassName={styles.slide} />
        <div className={styles.shade} aria-hidden />
        <div className={styles.heroInner}>
          <p className={styles.heroEyebrow}>HI-HIGH RECRUIT</p>
          <h1 id="recruit-title" className={styles.heroTitle}>
            {open ? (
              <>
                {term && <span className={styles.heroTerm}>{term}기</span>} 신입 부원 모집
              </>
            ) : (
              "지금은 모집 기간이 아니에요"
            )}
          </h1>
          {open ? (
            <p className={styles.heroPeriod}>
              {config.recruit_period ? (
                <>
                  <span>접수 기간</span> {config.recruit_period}
                </>
              ) : (
                "지원서를 받고 있어요"
              )}
            </p>
          ) : (
            <p className={styles.heroPeriod}>{nextNotice || "다음 접수 일정은 인스타그램과 이메일로 먼저 알려드려요."}</p>
          )}
          <div className={styles.heroActions}>
            {open ? (
              <JumpLink target="recruit-download" className={styles.heroButton} ariaLabel="신입 부원 지원하기: 지원서 양식 내려받기로 이동">
                지원하기
              </JumpLink>
            ) : (
              <>
                <span className={styles.heroButton} data-closed aria-disabled="true">
                  모집 마감
                </span>
                <JumpLink target="recruit-alert-title" className={styles.heroLink}>
                  다음 모집 알림 받기
                </JumpLink>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ② 안내 · 일정 */}
      {(paragraphs.length > 0 || stages.length > 0) && (
        <section className={styles.info} aria-label="모집 안내와 일정">
          {paragraphs.length > 0 && (
            <div className={styles.intro}>
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
          {stages.length > 0 && (
            <div className={styles.schedule}>
              <h2 id="recruit-schedule-title" className={styles.sectionLabel}>
                {open ? "모집 일정" : "다음 모집 일정"}
              </h2>
              <ol className={styles.stages} aria-labelledby="recruit-schedule-title">
                {stages.map((s, i) => (
                  <li key={`${s.stage}-${i}`} data-now={i === currentIndex || undefined} aria-current={i === currentIndex ? "step" : undefined}>
                    <span className={styles.stageNo} aria-hidden>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <b>{s.stage}</b>
                    <span className={styles.stagePeriod}>{s.period}</span>
                    {i === currentIndex && <em>진행 중</em>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {/* ③ 접수 영역 */}
      <section id="recruit-apply" className={styles.apply} aria-label="지원서 접수" data-closed={!open || undefined}>
        {open ? (
          <>
            <div className={styles.step}>
              <div className={styles.stepHead}>
                <p className={styles.stepNo}>STEP 1</p>
                <h2 id="recruit-download" tabIndex={-1} className={styles.stepTitle}>
                  지원서 양식 내려받기
                </h2>
              </div>
              <div className={styles.stepBody}>
                <p className={styles.stepText}>{fileUrl ? `양식을 내려받아 작성한 뒤 ${FILE_RULE}로 저장해 주세요.` : "양식은 문의 이메일로 요청해 주세요."}</p>
                <div className={styles.stepActions}>
                  {fileUrl && (
                    <a className={styles.download} href={fileUrl} target="_blank" rel="noopener noreferrer">
                      양식 내려받기
                    </a>
                  )}
                  <JumpLink target="recruit-submit" className={styles.textLink}>
                    작성한 지원서 제출하기
                  </JumpLink>
                </div>
              </div>
            </div>

            <div className={styles.step}>
              <div className={styles.stepHead}>
                <p className={styles.stepNo}>STEP 2</p>
                <h2 id="recruit-submit" tabIndex={-1} className={styles.stepTitle}>
                  작성한 지원서 제출하기
                </h2>
              </div>
              <div className={styles.stepBody}>
                {fallbackForm ? (
                  <>
                    <p className={styles.stepText}>지금은 구글폼으로 제출을 받고 있어요. 파일을 올리려면 구글 로그인이 필요해요.</p>
                    <div className={styles.stepActions}>
                      <a className={styles.download} href={config.recruit_form_url} target="_blank" rel="noopener noreferrer">
                        구글폼으로 제출하기
                      </a>
                    </div>
                  </>
                ) : (
                  <>
                    <p className={styles.stepText}>로그인 없이 바로 제출돼요. 제출하면 운영진에게 알림이 가요.</p>
                    <ApplicationForm prepare={prepareApplicationAction} complete={completeApplicationAction} contactEmail={config.contact_email} />
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className={styles.step}>
              <div className={styles.stepHead}>
                <p className={styles.stepNo}>CLOSED</p>
                <h2 className={styles.stepTitle}>지금은 지원서를 받지 않아요</h2>
              </div>
              <div className={styles.stepBody}>
                <p className={styles.stepText}>{nextNotice || "다음 모집 일정이 정해지면 아래 이메일 알림으로 먼저 알려드릴게요."}</p>
                {config.instagram_url && (
                  <a className={styles.textLink} href={config.instagram_url} target="_blank" rel="noopener noreferrer">
                    인스타그램에서 소식 보기
                  </a>
                )}
              </div>
            </div>
            <div id="recruit-alert" className={styles.step}>
              <div className={styles.stepHead}>
                <p className={styles.stepNo}>GET NOTIFIED</p>
                <h2 id="recruit-alert-title" tabIndex={-1} className={styles.stepTitle}>
                  접수 일정 미리 받기
                </h2>
              </div>
              <div className={styles.stepBody}>
                <p className={styles.stepText}>
                  이메일을 남기면 지원서 접수가 열릴 때 일정과 지원 방법을 메일로 보내드려요. 모집 안내에만 쓰고, 그 모집이 끝나면 지워요.
                </p>
                <form action={subscribeRecruitAlertFormAction} className={styles.alertForm}>
                  <label className="recruit-alert-hp" aria-hidden="true">
                    웹사이트
                    <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
                  </label>
                  <label className={styles.field}>
                    <span>이메일</span>
                    <input type="email" name="email" required maxLength={120} placeholder="you@example.com" autoComplete="email" inputMode="email" />
                  </label>
                  <button className={styles.submit} type="submit">
                    알림 신청
                  </button>
                </form>
                <Suspense fallback={null}>
                  <RecruitAlertStatus />
                </Suspense>
              </div>
            </div>
          </>
        )}

        {(config.contact_email || config.instagram_url) && (
          <p className={styles.contact}>
            문의 {config.contact_email && <a href={`mailto:${config.contact_email}`}>{config.contact_email}</a>}
            {config.contact_email && config.instagram_url && " · "}
            {config.instagram_url && (
              <a href={config.instagram_url} target="_blank" rel="noopener noreferrer">
                인스타그램
              </a>
            )}
          </p>
        )}
      </section>
    </main>
  );
}

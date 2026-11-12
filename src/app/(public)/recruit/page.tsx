// SCR-P07 모집 · 지원 (FN-P15 · P15a, 2026-11-11 리디자인).
// ① 첫 화면: 실제 활동 사진(운영진이 SCR-A13에서 관리, 6초 크로스페이드) + 왼쪽 짙은 초록 그라데이션 위에 기수 · 접수 기간 · '지원하기'.
//    '지원하기'는 신입 부원 지원서 접수(같은 페이지 아래로 이동). 상단 메뉴의 외부 '활동 신청'과는 다른 버튼이다.
// ② 아이보리 바탕: 안내문 · 모집 일정(데스크톱 한 줄, 휴대폰 세로) · 부서 안내(부서별 핵심 문장 + 부서 혜택).
// ③ 지원 단계(components/recruit/recruit-steps.tsx): '지원하기'를 누르면 일정 아래에 STEP 1 양식 내려받기가 열리고,
//    내려받기를 시작하면 같은 자리에서 STEP 2 제출(로그인 없이 S3 직접 업로드, 운영진 알림 그대로)로 바뀐다. 한 번에 한 단계만.
// 모집이 닫혀 있으면 첫 화면이 '다음 모집 소식, 카카오톡으로 받아보세요' + 채널 추가 버튼이 된다(작은 상태 표시 '모집 예정' · '모집 마감')
// (2026-11-11 이메일 알림 신청 대체). recruit_form_url이 있으면 제출 폼 대신 구글폼 버튼(폴백). 정적 페이지(ISR + config · templates 태그).
import type { Metadata } from "next";
import { HeroSlides } from "@/components/recruit/recruit-hero";
import { RecruitIntro } from "@/components/recruit/recruit-intro";
import { ApplyStartButton, RecruitSteps } from "@/components/recruit/recruit-steps";
import { toDownloadUrl } from "@/lib/download-url";
import { todayKST } from "@/lib/format";
import { KAKAO_CHANNEL_COPY } from "@/lib/copy";
import { splitLines } from "@/lib/dept-card";
import { bodyParagraphs, titleLines } from "@/lib/recruit-intro";
import { isRecruitOpen, RECRUIT_STATUS_LABEL, recruitStatus } from "@/lib/recruit-status";
import { getSiteConfig } from "@/lib/repo/config";
import { getRecruitHeroSlides } from "@/lib/repo/recruit-hero";
import { getTemplates } from "@/lib/repo/templates";
import { ALLOWED_EXTENSIONS, formatStageDates, MAX_FILE_MB, parseSchedule, periodMatchesFirstStage, scheduleStatus } from "@/lib/schemas/applicant";
import { completeApplicationAction, prepareApplicationAction } from "./actions";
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
  // 모집 중 = 스위치 + 서류 접수 기간 안(기간이 지나면 저절로 닫힌다)
  const open = isRecruitOpen(config, todayKST());
  // 안내문(제목 · 본문): 둘 다 비면 영역을 접는다
  const hasIntro = titleLines(config.recruit_title).length > 0 || bodyParagraphs(config.recruit_text).length > 0;
  const fileUrl = open ? await resolveFormFileUrl(config.recruit_file_url) : "";
  const term = config.recruit_term;
  const nextNotice = config.recruit_next_notice;
  const kakaoUrl = config.kakao_channel_url;
  const status = recruitStatus(config, todayKST());
  const today = todayKST();
  const stages = parseSchedule(config.recruit_schedule, today);
  const { currentIndex } = scheduleStatus(stages, today);
  // 부서 안내: 홈 부서 카드와 같은 핵심 문장 + 부서 혜택(사이트 설정에서 관리)
  const depts = [
    { name: "봉사부", lead: config.dept_volunteer_lead, perk: config.dept_volunteer_perk },
    { name: "문화부", lead: config.dept_culture_lead, perk: config.dept_culture_perk },
    { name: "홍보부", lead: config.dept_promo_lead, perk: config.dept_promo_perk },
  ].filter((d) => d.lead || d.perk);
  // 첫 화면 접수 기간과 첫 일정 카드는 따로 적는 설정값이라, 날짜가 어긋나면 로그로 알린다
  if (open && !periodMatchesFirstStage(config.recruit_period, stages, today)) {
    console.warn("[recruit] recruit_period differs from first recruit_schedule stage", { period: config.recruit_period, stage: stages[0]?.period });
  }

  return (
    <main className={styles.page}>
      {/* ① 첫 화면 */}
      <section className={styles.hero} aria-labelledby="recruit-title" data-photos={slides.length > 0 || undefined}>
        <HeroSlides slides={slides} className={styles.slides} imageClassName={styles.slide} />
        <div className={styles.shade} aria-hidden />
        <div className={styles.heroInner}>
          <p className={styles.heroEyebrow}>
            HI-HIGH RECRUIT
            {!open && <span className={styles.heroStatus}>{RECRUIT_STATUS_LABEL[status]}</span>}
          </p>
          {open ? (
            <>
              <h1 id="recruit-title" className={styles.heroTitle}>
                {term && <span className={styles.heroTerm}>{term}기</span>} 신입 부원 모집
              </h1>
              <p className={styles.heroPeriod}>
                {config.recruit_period ? (
                  <>
                    <span>접수 기간</span> {config.recruit_period}
                  </>
                ) : (
                  "지원서를 받고 있어요"
                )}
              </p>
              <div className={styles.heroActions}>
                <ApplyStartButton className={styles.heroButton} />
              </div>
            </>
          ) : kakaoUrl ? (
            // 비모집: 첫 화면에서 바로 카카오톡 채널 친구 추가(누르면 채널로 이동만, 사이트에 신청 기록 없음)
            <>
              <h1 id="recruit-title" className={styles.heroTitle}>
                {KAKAO_CHANNEL_COPY.title}
              </h1>
              <p className={styles.heroPeriod}>{KAKAO_CHANNEL_COPY.description}</p>
              {nextNotice && <p className={styles.heroNext}>{nextNotice}</p>}
              <div className={styles.heroActions}>
                <a className={styles.heroButton} href={kakaoUrl} target="_blank" rel="noopener noreferrer">
                  {KAKAO_CHANNEL_COPY.button}
                </a>
              </div>
            </>
          ) : (
            // 채널 링크가 없으면 모집 상태 안내만
            <>
              <h1 id="recruit-title" className={styles.heroTitle}>
                지금은 모집 기간이 아니에요
              </h1>
              <p className={styles.heroPeriod}>{nextNotice || "다음 접수 일정은 인스타그램으로 먼저 알려드려요."}</p>
            </>
          )}
        </div>
      </section>

      {/* ② 안내 · 일정 */}
      {(hasIntro || stages.length > 0 || depts.length > 0) && (
        <section className={styles.info} aria-label="모집 안내와 일정">
          {hasIntro && (
            <RecruitIntro title={config.recruit_title} body={config.recruit_text} />
          )}
          {stages.length > 0 && (
            <div className={styles.schedule}>
              <h2 id="recruit-schedule-title" className={styles.sectionLabel}>
                {open ? "모집 일정" : "다음 모집 일정"}
              </h2>
              <ol className={styles.stages} aria-labelledby="recruit-schedule-title">
                {stages.map((s, i) => (
                  <li key={`${s.stage}-${i}`} aria-current={i === currentIndex ? "step" : undefined}>
                    <span className={styles.stageName}>{s.stage}</span>
                    <span className={styles.stageDate}>{formatStageDates(s)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {depts.length > 0 && (
            <div className={styles.depts}>
              <h2 id="recruit-depts-title" className={styles.sectionLabel}>
                부서 안내
              </h2>
              <ul className={styles.deptList} aria-labelledby="recruit-depts-title">
                {depts.map((d) => (
                  <li key={d.name}>
                    <h3 className={styles.deptName}>{d.name}</h3>
                    {d.lead && <p className={styles.deptLead}>{splitLines(d.lead).join(" ")}</p>}
                    {d.perk && (
                      <p className={styles.deptPerk}>
                        <b>부서 혜택</b>
                        {d.perk}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* ③ 지원 단계(모집 중) — '지원하기'를 누르면 열린다 */}
      {open && (
        <RecruitSteps
          fileUrl={fileUrl ? toDownloadUrl(fileUrl) : ""}
          fileRule={FILE_RULE}
          fallbackFormUrl={config.recruit_form_url}
          contactEmail={config.contact_email}
          prepare={prepareApplicationAction}
          complete={completeApplicationAction}
        />
      )}

    </main>
  );
}

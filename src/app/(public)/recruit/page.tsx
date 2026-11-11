// SCR-P07 모집 · 지원 (FN-P15 · P15a, 2026-11-11 리디자인).
// ① 첫 화면: 실제 활동 사진(운영진이 SCR-A13에서 관리, 6초 크로스페이드) + 왼쪽 짙은 초록 그라데이션 위에 기수 · 접수 기간 · '지원하기'.
//    '지원하기'는 신입 부원 지원서 접수(같은 페이지 아래로 이동). 상단 메뉴의 외부 '활동 신청'과는 다른 버튼이다.
// ② 아이보리 바탕: 안내문 · 모집 일정(데스크톱 한 줄, 휴대폰 세로).
// ③ 지원 단계(components/recruit/recruit-steps.tsx): '지원하기'를 누르면 일정 아래에 STEP 1 양식 내려받기가 열리고,
//    내려받기를 시작하면 같은 자리에서 STEP 2 제출(로그인 없이 S3 직접 업로드, 운영진 알림 그대로)로 바뀐다. 한 번에 한 단계만.
// 모집이 닫혀 있으면 첫 화면 버튼과 아래 안내가 같은 상태('모집 예정' · '모집 마감')를 보여 주고, 카카오톡 채널 친구 추가로 다음 소식을 받게 한다
// (2026-11-11 이메일 알림 신청 대체). recruit_form_url이 있으면 제출 폼 대신 구글폼 버튼(폴백). 정적 페이지(ISR + config · templates 태그).
import type { Metadata } from "next";
import Link from "next/link";
import { HeroSlides, JumpLink } from "@/components/recruit/recruit-hero";
import { RecruitIntro } from "@/components/recruit/recruit-intro";
import { ApplyStartButton, RecruitSteps } from "@/components/recruit/recruit-steps";
import { toDownloadUrl } from "@/lib/download-url";
import { todayKST } from "@/lib/format";
import { KAKAO_CHANNEL_COPY } from "@/lib/copy";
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
            <p className={styles.heroPeriod}>{nextNotice || (kakaoUrl ? "다음 접수 일정은 카카오톡 채널로 먼저 알려드려요." : "다음 접수 일정은 인스타그램으로 먼저 알려드려요.")}</p>
          )}
          <div className={styles.heroActions}>
            {open ? (
              <ApplyStartButton className={styles.heroButton} />
            ) : (
              <>
                <span className={styles.heroButton} data-closed aria-disabled="true">
                  {RECRUIT_STATUS_LABEL[status]}
                </span>
                {kakaoUrl && (
                  <JumpLink target="recruit-notify-title" className={styles.heroLink}>
                    다음 모집 소식 받기
                  </JumpLink>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* ② 안내 · 일정 */}
      {(hasIntro || stages.length > 0) && (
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

      {/* ③ 비모집(모집 예정 · 마감): 카카오톡 채널 친구 추가 안내(메인 마지막 화면과 같은 문구). 버튼은 채널로 이동만 하고 사이트에 신청 기록을 남기지 않는다.
          채널 링크가 없으면 모집 상태 안내만. 연락처는 공통 푸터에서 한 번만 */}
      {!open && (
        <section id="recruit-notify" className={styles.notify} aria-labelledby="recruit-notify-title">
          <p className={styles.notifyStatus}>{RECRUIT_STATUS_LABEL[status]}</p>
          <h2 id="recruit-notify-title" tabIndex={-1} className={styles.notifyTitle}>
            {kakaoUrl ? KAKAO_CHANNEL_COPY.title : status === "upcoming" ? "다음 모집을 준비하고 있어요" : "지금은 지원서를 받지 않아요"}
          </h2>
          {kakaoUrl ? (
            <p className={styles.notifyText}>{KAKAO_CHANNEL_COPY.description}</p>
          ) : (
            !nextNotice && <p className={styles.notifyText}>다음 모집 일정이 정해지면 인스타그램으로 알려드려요.</p>
          )}
          {nextNotice && <p className={styles.notifyNext}>{nextNotice}</p>}
          <div className={styles.notifyActions}>
            {kakaoUrl && (
              <a className={styles.notifyButton} href={kakaoUrl} target="_blank" rel="noopener noreferrer">
                {KAKAO_CHANNEL_COPY.button}
              </a>
            )}
            <Link className={styles.textLink} href="/activities">
              지난 활동 둘러보기
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}

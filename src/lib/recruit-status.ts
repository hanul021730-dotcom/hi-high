// FN-P15 모집 상태: 모집 중 · 모집 예정 · 모집 마감. 메인 마지막 화면 · /recruit · 지원서 제출 · 모집 설정이 같은 판단을 쓴다.
// 모집 중 = '모집 페이지 열기'(recruit_on)가 켜져 있고, 오늘이 접수 일정의 '서류 접수' 기간 안(2026-11-11 자동 닫힘).
//   서류 접수 날짜를 못 읽으면 스위치만 본다. 모집 예정 = 서류 접수 시작 전이거나 '다음 접수 일정 안내'가 있음. 나머지는 모집 마감.
import { parseSchedule, type ScheduleStage } from "@/lib/schemas/applicant";

export type RecruitStatus = "open" | "upcoming" | "closed";

export const RECRUIT_STATUS_LABEL: Record<RecruitStatus, string> = { open: "모집 중", upcoming: "모집 예정", closed: "모집 마감" };

type RecruitConfig = { recruit_on: boolean; recruit_schedule: string; recruit_next_notice: string };

/** 지원서를 받는 단계: 이름에 '접수'가 들어간 첫 단계, 없으면 날짜가 있는 첫 단계. */
export function intakeStage(stages: ScheduleStage[]): ScheduleStage | null {
  return stages.find((s) => /접수/.test(s.stage) && s.start && s.end) ?? stages.find((s) => s.start && s.end) ?? null;
}

/** 지금 지원서를 받는가(공개 화면 · 제출 서버 검사 공통). */
export function isRecruitOpen(config: RecruitConfig, today: string): boolean {
  if (!config.recruit_on) return false;
  const stage = intakeStage(parseSchedule(config.recruit_schedule, today));
  if (!stage?.start || !stage.end) return true;
  return stage.start <= today && today <= stage.end;
}

export function recruitStatus(config: RecruitConfig, today: string): RecruitStatus {
  if (isRecruitOpen(config, today)) return "open";
  const intake = intakeStage(parseSchedule(config.recruit_schedule, today));
  if (intake?.start && today < intake.start) return "upcoming";
  return config.recruit_next_notice.trim() ? "upcoming" : "closed";
}

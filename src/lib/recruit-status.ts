// FN-P15 모집 상태: 모집 중(recruit_on) · 모집 예정(다음 일정이나 다음 접수 안내가 있음) · 모집 마감.
// 메인 마지막 화면과 /recruit가 같은 판단을 쓴다.
import { parseSchedule, scheduleStatus } from "@/lib/schemas/applicant";

export type RecruitStatus = "open" | "upcoming" | "closed";

export const RECRUIT_STATUS_LABEL: Record<RecruitStatus, string> = { open: "모집 중", upcoming: "모집 예정", closed: "모집 마감" };

export function recruitStatus(config: { recruit_on: boolean; recruit_schedule: string; recruit_next_notice: string }, today: string): RecruitStatus {
  if (config.recruit_on) return "open";
  const { next } = scheduleStatus(parseSchedule(config.recruit_schedule, today), today);
  return next || config.recruit_next_notice.trim() ? "upcoming" : "closed";
}

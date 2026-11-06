// 모집 알림 신청 (FN-P15 사전 알림). RecruitAlerts 탭 한 행 = 이메일 하나.
import { z } from "zod";

export const RECRUIT_ALERT_TAB = "RecruitAlerts";
export const RECRUIT_ALERT_COOKIE = "hh_recruit_ts";
export const RECRUIT_ALERT_LIMIT = 2000;

export const RecruitAlertInputSchema = z.object({
  email: z.preprocess((v) => String(v ?? "").trim().toLowerCase(), z.email("이메일 주소를 확인해 주세요").max(120, "이메일이 너무 길어요")),
});

export type RecruitAlertInput = z.infer<typeof RecruitAlertInputSchema>;

/** 시트 한 행. 열 이름 = 헤더 이름. */
export type RecruitAlertRow = { created_at: string; email: string; term: string; status: "active"; note: string };

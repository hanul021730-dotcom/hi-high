// Config 탭 (DSGN-02 §2.1) → SiteConfig. 없는 키는 기본값, 모르는 키는 무시.
import { z } from "zod";
import { Dept } from "./common";

const bool = z.preprocess((v) => String(v ?? "").trim().toUpperCase() === "TRUE", z.boolean());
const int = (fallback: number) =>
  z.preprocess((v) => {
    const n = Number(String(v ?? "").replace(/[,\s]/g, ""));
    return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : fallback;
  }, z.number().int());
/** 모집 안내문 초깃값(운영진이 사이트 설정에서 바꾼다). */
export const RECRUIT_TITLE_DEFAULT = "이번 주말,\n하이하이랑 뭐 해요?";
export const RECRUIT_BODY_DEFAULT =
  "다른 학교 친구들과 모여 봉사를 하고, 해보고 싶던 버킷리스트도 하나씩 실천해요.\n주로 금·토·일에 만나요. 자주 얼굴 볼 수 있는 분이면 반가워요.";

const text = (max: number, fallback = "") =>
  z.preprocess((v) => (v == null ? fallback : String(v).trim()), z.string().max(max));
const url = (fallback: string) =>
  z.preprocess((v) => {
    const s = String(v ?? "").trim();
    return /^https?:\/\//.test(s) ? s : fallback;
  }, z.string());

/** 홈 부서 소개 카드(SCR-P01) · 모집 페이지 부서 안내(SCR-P07) 초깃값. 운영진이 사이트 설정에서 바꾼다. 핵심 문장은 줄바꿈 그대로 보인다. */
export const DEPT_CARD_DEFAULTS = {
  volunteer: {
    lead: "부원들과 조를 짜서\n봉사를 기획해요.",
    examples: "어린이집 산타 봉사 · 제과제빵 봉사 · 농활",
    perk: "농활처럼 인기 있는 봉사에 선착순 없이 미리 이름을 올릴 수 있어요.",
  },
  culture: {
    lead: "같이 해보고 싶은 버킷리스트를 모아\n모임을 기획해요.",
    examples: "볼링 · 을지로 모임 · 월미도 당일치기 여행",
    perk: "일일호프 · 할로윈 파티처럼 인기 있는 버킷에 선착순 없이 미리 이름을 올릴 수 있어요.",
  },
  promo: {
    lead: "활동 현장을 취재하고\n카드뉴스로 전해요.",
    examples: "카드뉴스 제작 · 활동 촬영 · 인스타그램 · 카페 관리",
    perk: "활동을 기록하려고 봉사 · 버킷에 우선 참여해요. 선착순 없이 미리 이름을 올릴 수 있어요.",
  },
} as const;

export const SiteConfigSchema = z.object({
  club_name: text(30, "HI-HIGH"),
  banner_title: text(60, "함께하면, 더 높이 닿을 수 있어요."),
  banner_subtitle: text(120, "서로 하이파이브하는 봉사 동아리"),
  banner_file_id: text(80),
  member_count: int(0),
  total_member_count: int(0),
  term_member_counts: text(400),
  founded_year: int(0),
  notice_on: bool,
  notice_text: text(80),
  notice_url: url(""),
  mvp_month: text(7),
  mvp_name: text(20),
  mvp_dept: z.preprocess((v) => String(v ?? "").trim(), Dept.or(z.literal(""))),
  mvp_reason: text(80),
  apply_url: url("https://dqdah6kfngwp0.cloudfront.net/"),
  instagram_url: url(""),
  contact_email: text(120),
  // 푸터 CONTACT 칸 (BL-44). 키가 없으면 기본 카페 주소, 일부러 비우면 빈 값(→ 이메일 표시)
  cafe_url: z.preprocess((v) => {
    if (v == null) return "https://cafe.naver.com/skybluej7n94";
    const s = String(v).trim();
    return /^https?:\/\//.test(s) ? s : "";
  }, z.string()),
  finance_on: bool,
  current_term: int(0),
  about_text: text(4000),
  dept_promo_desc: text(300, "카드뉴스 · SNS 운영"),
  dept_culture_desc: text(300, "버킷 활동 · 행사 기획"),
  dept_volunteer_desc: text(300, "정기 · 외부 봉사"),
  // 부서 카드: 핵심 문장(줄바꿈 유지) · 활동 예시 한 줄(가운데점으로 구분) · 부서 혜택(모집 페이지 부서 안내)
  dept_volunteer_lead: text(120, DEPT_CARD_DEFAULTS.volunteer.lead),
  dept_volunteer_examples: text(120, DEPT_CARD_DEFAULTS.volunteer.examples),
  dept_volunteer_perk: text(200, DEPT_CARD_DEFAULTS.volunteer.perk),
  dept_culture_lead: text(120, DEPT_CARD_DEFAULTS.culture.lead),
  dept_culture_examples: text(120, DEPT_CARD_DEFAULTS.culture.examples),
  dept_culture_perk: text(200, DEPT_CARD_DEFAULTS.culture.perk),
  dept_promo_lead: text(120, DEPT_CARD_DEFAULTS.promo.lead),
  dept_promo_examples: text(120, DEPT_CARD_DEFAULTS.promo.examples),
  dept_promo_perk: text(200, DEPT_CARD_DEFAULTS.promo.perk),
  recruit_on: bool,
  recruit_term: text(10),
  recruit_period: text(60),
  // 모집 안내문(SCR-P07 ②): 제목 · 본문. 시트에 칸이 아직 없을 때만 초깃값, 비워 저장하면 화면에서 접힌다
  recruit_title: text(200, RECRUIT_TITLE_DEFAULT),
  recruit_text: text(1000, RECRUIT_BODY_DEFAULT),
  recruit_form_url: url(""),
  recruit_file_url: url(""),
  recruit_next_notice: text(80),
  kakao_channel_url: url(""), // 카카오톡 채널 친구 추가 링크(메인 하단 · 모집 비모집 화면의 '카카오톡 채널 추가하기')
  recruit_schedule: text(600), // 한 줄에 하나 `단계|기간` (FN-P15)
  recruit_notify_email: text(120, "hihigh0909@naver.com"), // 접수 알림 메일(Apps Script가 읽는다, FN-P15a)
  recruit_hero: text(1200), // 모집 첫 화면 사진 목록(SCR-A13). 한 줄에 `파일ID|가로%|세로%`, 줄 순서 = 보이는 순서
  recruit_hero_folder_id: text(80), // 그 사진을 올리는 드라이브 폴더(공통 부서 폴더 아래, 첫 업로드 때 사이트가 만든다)
  recruit_folder_id: text(80), // 드라이브 지원서 폴더 ID(공용 계정 소유). 접수된 지원서를 {기수}기/ 로 복사한다. 비면 복사하지 않는다
  voice_on: bool,
  notices_on: bool, // 공지사항 게시판(BL-47). 한 줄 공지 띠 notice_on과는 다른 설정이다
});

export type SiteConfig = z.infer<typeof SiteConfigSchema>;

/** 운영진 화면에서 저장할 수 있는 키 (API 명세서 2.4). 그 외 키는 무시한다. */
export const SettingsInputSchema = z.object({
  about_text: z.string().trim().max(4000),
  member_count: z.coerce.number().int().min(0).max(999),
  total_member_count: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().int().min(0).max(99999)),
  term_member_counts: z
    .string()
    .trim()
    .max(400)
    .refine((v) => v === "" || /^\d{1,4}(\s*,\s*\d{1,4})*$/.test(v), "기수별 인원은 1기부터 숫자를 쉼표로 이어 적어 주세요 (예: 38, 57, 97)"),
  founded_year: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().int().refine((n) => n === 0 || (n >= 1900 && n <= 2100), "연도를 4자리로 적어 주세요")),
  current_term: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().int().min(0).max(999)),
  notice_on: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  notice_text: z.string().trim().max(60),
  notice_url: z.string().trim().max(500).refine((v) => v === "" || /^https:\/\//.test(v), "https 주소만 넣을 수 있어요"),
  mvp_month: z.string().trim().refine((v) => v === "" || /^\d{4}-\d{2}$/.test(v), "YYYY-MM 형식으로 적어 주세요"),
  mvp_name: z.string().trim().max(20),
  mvp_dept: Dept.or(z.literal("")),
  mvp_reason: z.string().trim().max(60),
  apply_url: z.string().trim().url().startsWith("https://"),
  instagram_url: z.string().trim().max(500).refine((v) => v === "" || /^https:\/\//.test(v), "https 주소만 넣을 수 있어요"),
  cafe_url: z.string().trim().max(500).refine((v) => v === "" || /^https:\/\//.test(v), "https 주소만 넣을 수 있어요"),
  finance_on: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  recruit_on: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  recruit_term: z.string().trim().max(10),
  recruit_period: z.string().trim().max(60),
  recruit_title: z.string().trim().max(200, "안내문 제목은 200자까지예요"),
  recruit_text: z.string().trim().max(1000, "안내문 본문은 1000자까지예요"),
  recruit_form_url: z.string().trim().max(500).refine((v) => v === "" || /^https:\/\//.test(v), "https 주소만 넣을 수 있어요"),
  recruit_file_url: z.string().trim().max(500).refine((v) => v === "" || /^https:\/\//.test(v), "https 주소만 넣을 수 있어요"),
  recruit_next_notice: z.string().trim().max(80),
  // 채널 관리자센터가 주는 http:// 주소도 받아서 https://로 바꿔 저장한다(앞뒤 공백 · 주소창의 www 없이)
  kakao_channel_url: z.preprocess(
    (v) =>
      String(v ?? "")
        .trim()
        .replace(/^http:\/\//i, "https://"),
    z
      .string()
      .max(300)
      .refine((v) => v === "" || /^https:\/\/(pf|open)\.kakao\.com\/\S+$/i.test(v), "카카오톡 채널 주소(pf.kakao.com/…)를 넣어 주세요"),
  ),
  recruit_schedule: z.string().trim().max(600, "접수 일정은 600자까지예요"),
  recruit_notify_email: z.string().trim().max(120).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "이메일 주소를 확인해 주세요"),
  recruit_folder_id: z
    .string()
    .trim()
    .max(200)
    .transform((v) => extractDriveId(v)),
  dept_volunteer_lead: z.string().trim().max(120, "핵심 문장은 120자까지예요"),
  dept_volunteer_examples: z.string().trim().max(120, "활동 예시는 120자까지예요"),
  dept_volunteer_perk: z.string().trim().max(200, "부서 혜택은 200자까지예요"),
  dept_culture_lead: z.string().trim().max(120, "핵심 문장은 120자까지예요"),
  dept_culture_examples: z.string().trim().max(120, "활동 예시는 120자까지예요"),
  dept_culture_perk: z.string().trim().max(200, "부서 혜택은 200자까지예요"),
  dept_promo_lead: z.string().trim().max(120, "핵심 문장은 120자까지예요"),
  dept_promo_examples: z.string().trim().max(120, "활동 예시는 120자까지예요"),
  dept_promo_perk: z.string().trim().max(200, "부서 혜택은 200자까지예요"),
  voice_on: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  notices_on: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});

export type SettingsInput = z.infer<typeof SettingsInputSchema>;
export const SETTINGS_KEYS = Object.keys(SettingsInputSchema.shape) as (keyof SettingsInput)[];

/** 모집 설정(SCR-A14, Recruiting 메뉴)에서 저장하는 키. 나머지는 사이트 설정(SCR-A03). 두 화면은 서로의 키를 건드리지 않는다. */
export const RECRUIT_SETTINGS_KEYS = SETTINGS_KEYS.filter((k) => k.startsWith("recruit_") || k === "kakao_channel_url");
export const SITE_SETTINGS_KEYS = SETTINGS_KEYS.filter((k) => !RECRUIT_SETTINGS_KEYS.includes(k));
export type SettingsScope = "site" | "recruit";
export const settingsKeysFor = (scope: SettingsScope) => (scope === "recruit" ? RECRUIT_SETTINGS_KEYS : SITE_SETTINGS_KEYS);

/** 드라이브 링크(…/d/{id}/…, ?id={id}, folders/{id}) 또는 ID 자체에서 ID를 뽑는다. */
export function extractDriveId(value: string): string {
  const v = value.trim();
  if (v === "") return "";
  const m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(v) ?? /[?&]id=([A-Za-z0-9_-]{20,})/.exec(v) ?? /folders\/([A-Za-z0-9_-]{20,})/.exec(v);
  if (m?.[1]) return m[1];
  return /^[A-Za-z0-9_-]{20,}$/.test(v) ? v : "";
}

/** 기수별 인원 문자열("38, 57, 97")을 숫자 배열로. 1기부터 순서대로, 잘못된 칸은 건너뛴다. */
export function parseTermCounts(value: string): number[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => /^\d+$/.test(part))
    .map(Number);
}

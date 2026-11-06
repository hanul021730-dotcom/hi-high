// Voices 탭 · 한마디 입력 (DSGN-02 §2.7, FN-P16 · P17 · A09)
import { z } from "zod";
import { sheetBool, sheetText } from "./common";

export const VOICE_TAB = "Voices";
export const VOICE_COOKIE = "hh_voice_ts";
export const VOICE_ID_RE = /^V-\d{8}-[0-9a-f]{4}$/;

export const VOICE_KINDS = ["건의", "칭찬", "불편한 일", "그냥 한마디", "봉사/버킷 후기"] as const;
export const VoiceKind = z.enum(VOICE_KINDS);
export type VoiceKind = z.infer<typeof VoiceKind>;

/** 공개 화면 분류(2026-11-06): 저장된 종류는 그대로 두고 보기 · 쓰기만 두 묶음으로. 건의 · 불편한 일 = 건의사항, 나머지 = 자유글. */
export const VOICE_GROUPS = ["자유글", "건의사항"] as const;
export type VoiceGroup = (typeof VOICE_GROUPS)[number];
/** 쓰기 화면에서 고른 묶음을 저장할 종류 */
export const VOICE_GROUP_KIND: Record<VoiceGroup, VoiceKind> = { 자유글: "그냥 한마디", 건의사항: "건의" };
export function voiceGroup(kind: VoiceKind): VoiceGroup {
  return kind === "건의" || kind === "불편한 일" ? "건의사항" : "자유글";
}

export const VOICE_SCOPES = ["public", "staff"] as const;
export const VoiceScope = z.enum(VOICE_SCOPES);
export type VoiceScope = z.infer<typeof VoiceScope>;

const PHONE_RE = /0\d{1,2}-?\d{3,4}-?\d{4}/;
const EMAIL_RE = /\S+@\S+\.\S+/;

/** 본문에 연락처가 있으면 true (익명 보장: 저장 전에 거절). */
export function hasContact(body: string): boolean {
  return PHONE_RE.test(body) || EMAIL_RE.test(body);
}

export const VoiceInputSchema = z.object({
  kind: VoiceKind,
  scope: VoiceScope,
  body: z
    .string()
    .trim()
    .min(10, "10자 이상 적어 주세요")
    .max(500, "500자까지 적을 수 있어요")
    .refine((v) => !hasContact(v), "연락처는 적지 말아 주세요"),
});
export type VoiceInput = z.infer<typeof VoiceInputSchema>;

export const VoiceRowSchema = z.object({
  id: z.string().regex(VOICE_ID_RE),
  created_at: sheetText,
  kind: VoiceKind,
  scope: VoiceScope,
  body: z.string().trim().min(1),
  hidden: sheetBool,
  note: sheetText,
  month: sheetText,
});

export type Voice = {
  id: string;
  createdAt: string;
  kind: VoiceKind;
  scope: VoiceScope;
  body: string;
  hidden: boolean;
  note: string;
  month: string;
};

export const SetVoiceHiddenInputSchema = z.object({ id: z.string().regex(VOICE_ID_RE), hidden: z.boolean() });
export const SaveVoiceNoteInputSchema = z.object({ id: z.string().regex(VOICE_ID_RE), note: z.string().trim().max(200, "메모는 200자까지예요") });

/** 벽 카드에서 8줄 접기가 필요한 긴 본문인가(글자 수 · 줄 수 근사). */
export function isLongVoiceBody(body: string): boolean {
  return body.length > 190 || body.split("\n").length > 8;
}

// Notices 탭 — 공지사항 게시판 (FN-P20 공개 · FN-A14 운영진, 데이터정의서 2.14). 글만 받는다(사진 없음).
// Config `notices_on`이 꺼져 있으면 메뉴 · 공개 화면에서 사라지고 글은 시트에 보관만 된다.
import { z } from "zod";
import { sheetBool, sheetText } from "./common";

export const NOTICE_TAB = "Notices";
export const NOTICE_COLUMNS = ["id", "created_at", "title", "body", "pinned", "hidden"];
export const NOTICE_ID_RE = /^NT-\d{8}-[0-9a-f]{4}$/;

export const NoticeRowSchema = z.object({
  id: z.string().trim().regex(NOTICE_ID_RE),
  created_at: sheetText,
  title: z.string().trim().min(1).max(80),
  body: z.string().default(""), // 줄바꿈을 그대로 둔다
  pinned: sheetBool,
  hidden: sheetBool,
});

/** date = 작성일(YYYY-MM-DD, 읽지 못하면 ""), seq = 시트 행 번호(같은 날 글의 순서를 가르는 데 쓴다). */
export type Notice = { id: string; date: string; title: string; body: string; pinned: boolean; hidden: boolean; seq: number };

/**
 * 작성 일시 칸에서 날짜만 뽑는다. 사이트는 "2026-11-06 15:30"으로 쓰지만
 * 시트가 날짜로 바꿔 "2026. 11. 6 오후 3:30:00"처럼 내려와도 읽는다. 못 읽으면 "".
 */
export function leadingDate(value: string): string {
  const m = /^'?\s*(\d{4})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})/.exec(value);
  if (!m) return "";
  const mm = Number(m[2]);
  const dd = Number(m[3]);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return "";
  return `${m[1]}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

/** 고정 글 먼저, 그다음 최근 날짜 → 나중에 쓴 줄 순. */
export function sortNotices(items: readonly Notice[]): Notice[] {
  return [...items].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date) || b.seq - a.seq);
}

const formBool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const NoticeSaveInputSchema = z.object({
  id: z.string().regex(NOTICE_ID_RE).optional(), // 없으면 새 글
  title: z.string().trim().min(1, "제목을 적어 주세요").max(80, "제목은 80자까지"),
  body: z.string().trim().min(1, "내용을 적어 주세요").max(4000, "내용은 4000자까지"),
  pinned: formBool,
});
export type NoticeSaveInput = z.infer<typeof NoticeSaveInputSchema>;

export const SetNoticeHiddenInputSchema = z.object({ id: z.string().regex(NOTICE_ID_RE), hidden: z.boolean() });

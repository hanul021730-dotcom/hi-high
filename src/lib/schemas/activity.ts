// Activities 탭 (DSGN-02 §2.4) 행 → 도메인 타입
import { z } from "zod";
import { ActivityType, Dept, sheetBool, sheetDate, sheetInt, sheetText } from "./common";

export const ACTIVITY_ID_RE = /^A-\d{8}-[0-9a-f]{4}$/;

/** 인스타그램 게시물 · 릴스 주소만. 추적 파라미터(utm 등)는 뗀다. 아니면 "". (FN-P18) */
const INSTAGRAM_POST_RE = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/;
export function normalizeInstagramUrl(value: unknown): string {
  const m = INSTAGRAM_POST_RE.exec(String(value ?? "").trim());
  return m ? `https://www.instagram.com/${m[1]}/${m[2]}/` : "";
}
const instagramUrlCell = z.preprocess((v) => normalizeInstagramUrl(v), z.string());

export const ActivityRowSchema = z.object({
  id: z.string().regex(ACTIVITY_ID_RE),
  created_at: sheetText,
  updated_at: sheetText,
  source: z.enum(["form", "migration", "manual"]).catch("manual"),
  form_response_id: sheetText,
  dept: Dept,
  type: ActivityType.catch("기타"),
  title: z.string().trim().min(1).max(60),
  date: sheetDate,
  participants: sheetInt,
  author: z.string().trim().min(1).max(40),
  body: sheetText,
  folder_id: z.string().trim().min(10),
  folder_url: z.string().trim().default(""),
  cover_file_name: sheetText,
  instagram_url: instagramUrlCell, // 열이 없거나 잘못된 링크면 "" (행은 살린다)
  published: sheetBool,
  deleted: sheetBool,
  note: sheetText,
});

export type ActivityRow = z.infer<typeof ActivityRowSchema>;

/** 목록 카드 · 캐러셀에 필요한 만큼 */
export type ActivitySummary = {
  id: string;
  dept: Dept;
  type: ActivityType;
  title: string;
  date: string;
  author: string;
  participants: number | null;
  /** 후기 앞 120자(캐러셀 설명용, format.ts toExcerpt) */
  excerpt: string;
  folderId: string;
  coverFileName: string | null;
  /** images repo가 폴더를 읽어 채운다. 아직 안 읽었으면 null. */
  coverFileId: string | null;
  /** 인스타그램 게시물 주소(정규화됨). 없으면 null → 갤러리 카드는 활동 상세로 (FN-P18) */
  instagramUrl: string | null;
};

/** 갤러리 카드(FN-P18): 사진은 대표 사진 먼저, 최대 4장. */
export type GalleryActivity = ActivitySummary & { photos: { id: string; name: string }[] };

export type ActivityDetail = ActivitySummary & {
  body: string;
};

export type AdminActivity = ActivityDetail & {
  createdAt: string;
  updatedAt: string;
  source: ActivityRow["source"];
  published: boolean;
  deleted: boolean;
  note: string;
  folderUrl: string;
};

export const SetInstagramUrlInputSchema = z.object({
  id: z.string().regex(ACTIVITY_ID_RE),
  instagramUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || normalizeInstagramUrl(v) !== "", "인스타그램 게시물 주소(https://www.instagram.com/p/…)만 넣을 수 있어요")
    .transform(normalizeInstagramUrl),
});
export type SetInstagramUrlInput = z.infer<typeof SetInstagramUrlInputSchema>;

export const SetPublishedInputSchema = z.object({
  id: z.string().regex(ACTIVITY_ID_RE),
  published: z.boolean(),
  faceCheckConfirmed: z.boolean().default(false),
});
export type SetPublishedInput = z.infer<typeof SetPublishedInputSchema>;

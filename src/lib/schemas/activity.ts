// Activities 탭 (DSGN-02 §2.4) 행 → 도메인 타입
import { z } from "zod";
import { ActivityType, Dept, sheetBool, sheetDate, sheetInt, sheetText } from "./common";

export const ACTIVITY_ID_RE = /^A-\d{8}-[0-9a-f]{4}$/;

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
  published: sheetBool,
  deleted: sheetBool,
  note: sheetText,
});

export type ActivityRow = z.infer<typeof ActivityRowSchema>;

/** 목록 카드에 필요한 만큼 */
export type ActivitySummary = {
  id: string;
  dept: Dept;
  type: ActivityType;
  title: string;
  date: string;
  author: string;
  folderId: string;
  coverFileName: string | null;
  /** images repo가 폴더를 읽어 채운다. 아직 안 읽었으면 null. */
  coverFileId: string | null;
};

export type ActivityDetail = ActivitySummary & {
  participants: number | null;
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

export const SetPublishedInputSchema = z.object({
  id: z.string().regex(ACTIVITY_ID_RE),
  published: z.boolean(),
  faceCheckConfirmed: z.boolean().default(false),
});
export type SetPublishedInput = z.infer<typeof SetPublishedInputSchema>;

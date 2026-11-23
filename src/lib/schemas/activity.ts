// Activities 탭 (DSGN-02 §2.4) 행 → 도메인 타입
import { z } from "zod";
import { ACTIVITY_DEPT_CHOICES, ActivityType, Dept, sheetBool, sheetDate, sheetInt, sheetText } from "./common";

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
  type: ActivityType.catch("행사"), // 예전 유형(카드뉴스 · 기획 · 기타)도 여기서 "행사"로 (BL-81)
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

// ───────────── 운영진 활동 작성 · 수정 (FN-A12) ─────────────

export const ACTIVITY_BODY_MAX = 5000;
/** 서버 액션 본문 한도(1MB) 안에 들어가도록 브라우저에서 줄인 뒤 보낸다. */
export const PHOTO_UPLOAD_MAX_BYTES = 950_000;
export const PHOTO_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const optionalInt = z.preprocess(
  (v) => (v === "" || v == null ? undefined : Number(v)),
  z.number().int("정수로 써 주세요").min(0).max(9999).optional(),
);

export const ActivityFormInputSchema = z.object({
  title: z.string().trim().min(1, "제목을 써 주세요").max(60, "제목은 60자까지예요"),
  dept: z.enum(ACTIVITY_DEPT_CHOICES, { message: "부서를 골라 주세요" }),
  type: ActivityType,
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "날짜를 골라 주세요"),
  participants: optionalInt,
  author: z.string().trim().min(1, "작성자를 써 주세요").max(40),
  body: z.string().max(ACTIVITY_BODY_MAX, `본문은 ${ACTIVITY_BODY_MAX}자까지예요`).transform((v) => v.replace(/\r\n/g, "\n").trim()),
  instagramUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || normalizeInstagramUrl(v) !== "", "인스타그램 게시물 주소(https://www.instagram.com/p/…)만 넣을 수 있어요")
    .transform(normalizeInstagramUrl),
});
export type ActivityFormInput = z.infer<typeof ActivityFormInputSchema>;

export const CreateActivityInputSchema = ActivityFormInputSchema.extend({
  publish: z.boolean().default(false),
  faceCheckConfirmed: z.boolean().default(false),
}).refine((v) => !v.publish || v.faceCheckConfirmed, { message: "바로 공개하려면 얼굴 가림 · 동의 확인에 체크해 주세요.", path: ["faceCheckConfirmed"] });
export type CreateActivityInput = z.infer<typeof CreateActivityInputSchema>;

export const UpdateActivityInputSchema = ActivityFormInputSchema.extend({ id: z.string().regex(ACTIVITY_ID_RE) });
export type UpdateActivityInput = z.infer<typeof UpdateActivityInputSchema>;

export const ActivityPhotoRefSchema = z.object({
  id: z.string().regex(ACTIVITY_ID_RE),
  fileId: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/),
});

export const SetCoverInputSchema = z.object({
  id: z.string().regex(ACTIVITY_ID_RE),
  fileName: z.string().trim().min(1).max(200),
});

/** 드라이브에 저장할 파일 이름: 순서 번호 + 원래 이름(위험한 문자 제거). 이름순 정렬 = 올린 순서. */
export function photoFileName(order: number, original: string, mimeType = "image/jpeg"): string {
  const ext = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  const base = original
    .replace(/\.[A-Za-z0-9]{1,5}$/, "")
    .replace(/[\\/:*?"<>|#%{}~&]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return `${String(Math.max(1, order)).padStart(2, "0")}_${base || "photo"}.${ext}`;
}

/** 시트 셀에 쓸 글: =, +, -, @로 시작하면 수식으로 바뀌지 않게 ' 를 붙인다(시트에서는 보이지 않음). */
export function sheetSafeText(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

// 캐시 시간 · 태그 상수와 Next 캐시 API 호출을 이 파일에 가둔다 (DEV-01 원칙 7, ADR-01).
// Next 16.4: fetch(next: { revalidate, tags }) + updateTag(서버 액션) / revalidateTag(그 외).
import { revalidateTag, updateTag } from "next/cache";

export const REVALIDATE_SECONDS = 600;

export const TAGS = {
  config: "config",
  staff: "staff",
  history: "history",
  activities: "activities",
  drive: "drive",
  ledger: "ledger",
  templates: "templates",
  schedule: "schedule",
  voices: "voices",
  faq: "faq",
  reviews: "reviews",
  roadmap: "roadmap",
  notices: "notices",
} as const;

export type Tag = (typeof TAGS)[keyof typeof TAGS];

export const ALL_TAGS: Tag[] = Object.values(TAGS);

/** fetch에 넘길 캐시 옵션. 공개 데이터 읽기에만 쓴다. */
export function cacheOptions(...tags: Tag[]): { next: { revalidate: number; tags: Tag[] } } {
  return { next: { revalidate: REVALIDATE_SECONDS, tags } };
}

/** 운영진이 방금 바꾼 것을 바로 보게 한다. Server Action 안에서만 호출. */
export function invalidate(...tags: Tag[]): void {
  for (const tag of tags) updateTag(tag);
}

/** Route Handler 등 서버 액션 밖에서의 갱신(오래된 값을 잠시 보여주며 뒤에서 새로 읽음). */
export function revalidateInBackground(...tags: Tag[]): void {
  for (const tag of tags) revalidateTag(tag, "max");
}

/** 운영진 화면에서 바깥 숫자를 매번 새로 읽을 때(저장 안 함). */
export const NO_STORE = { cache: "no-store" } as const;

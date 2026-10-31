import "server-only";
// HI-HIGH 신청 사이트 일정 읽기 (FN-P04, FN-P12, DSGN-03 §4.4). 쓰기 없음, 실패 시 throw → 영역에서 처리.
import { cache } from "react";
import { cacheOptions, TAGS } from "@/lib/cache";
import { env } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { HihighResponseSchema, toScheduleItem, type ScheduleItem } from "@/lib/schemas/schedule";
import { seedSchedule } from "@/lib/seed";

export class ScheduleUnavailableError extends Error {
  constructor(message = "일정을 불러오지 못했어요") {
    super(message);
    this.name = "ScheduleUnavailableError";
  }
}

/** 전체 일정(날짜 오름차순). HIHIGH_API_BASE가 없으면 예시 일정. */
export const getSchedule = cache(async (): Promise<ScheduleItem[]> => {
  const base = env().HIHIGH_API_BASE;
  if (!base) return seedSchedule;
  let res: Response;
  try {
    res = await fetch(`${base.replace(/\/$/, "")}/activities`, { ...cacheOptions(TAGS.schedule), signal: AbortSignal.timeout(4000) });
  } catch (error) {
    throw new ScheduleUnavailableError(error instanceof Error ? error.message : undefined);
  }
  if (!res.ok) throw new ScheduleUnavailableError(`HI-HIGH ${res.status}`);
  const parsed = HihighResponseSchema.safeParse(await res.json());
  if (!parsed.success) throw new ScheduleUnavailableError("응답 형식이 달라요");
  return parsed.data.activities
    .map(toScheduleItem)
    .filter((x): x is ScheduleItem => x !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
});

/** 오늘 이후 일정 n건. */
export async function getUpcomingSchedule(limit = 3): Promise<ScheduleItem[]> {
  const today = todayKST();
  return (await getSchedule()).filter((s) => s.date >= today).slice(0, limit);
}

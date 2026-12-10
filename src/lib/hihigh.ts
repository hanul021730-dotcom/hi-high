import "server-only";
// HI-HIGH 신청 사이트 일정 읽기 (FN-P04, FN-P12, DSGN-03 §4.4). 쓰기 없음, 실패 시 throw → 영역에서 처리.
// 2026-12-09 신청 사이트 이전: 12기까지(2026-08 ~ 11월)는 옛 복제본에서 내려받은 고정 사본(schedule-archive.ts),
// 13기부터는 새 신청 사이트의 읽기 전용 목록(GET /reader/activities)을 읽는다. 그 목록은 지금 활동(비공개 · 지난 활동 포함)과
// 기수 리셋 때 신청 사이트가 보관한 지난 활동 요약을 합쳐 주므로, 신청 사이트에서 활동이 지워져도 일정에는 남는다.
// (제목 · 날짜 · 시간 · 장소 · 종류 · 모집 상태만 쓰고 신청자 정보는 없음)
import { cache } from "react";
import { signScheduleReaderToken } from "@/lib/auth/apply-sso";
import { cacheOptions, TAGS } from "@/lib/cache";
import { env } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { archivedSchedule } from "@/lib/schedule-archive";
import { HihighResponseSchema, mergeSchedule, toScheduleItem, type ScheduleItem } from "@/lib/schemas/schedule";

export class ScheduleUnavailableError extends Error {
  constructor(message = "일정을 불러오지 못했어요") {
    super(message);
    this.name = "ScheduleUnavailableError";
  }
}

async function readActivities(url: string, headers?: HeadersInit): Promise<unknown[]> {
  let res: Response;
  try {
    res = await fetch(url, { ...cacheOptions(TAGS.schedule), headers, signal: AbortSignal.timeout(4000) });
  } catch (error) {
    throw new ScheduleUnavailableError(error instanceof Error ? error.message : undefined);
  }
  if (!res.ok) throw new ScheduleUnavailableError(`HI-HIGH ${res.status}`);
  const parsed = HihighResponseSchema.safeParse(await res.json());
  if (!parsed.success) throw new ScheduleUnavailableError("응답 형식이 달라요");
  return parsed.data.activities;
}

/** 전체 일정(날짜 오름차순) = 12기까지 고정 사본 + 새 신청 사이트(13기~). 주소 · 비밀값이 없거나 새 사이트를 못 읽으면 고정 사본만. */
export const getSchedule = cache(async (): Promise<ScheduleItem[]> => {
  const { APPLY_READER_API_BASE: base, APPLY_READER_SECRET: secret } = env();
  if (!base || !secret) return mergeSchedule(archivedSchedule, []);
  const root = base.replace(/\/$/, "");
  try {
    // 토큰은 10분 칸마다 같은 값이라 fetch 캐시(10분)가 그대로 동작한다
    const raw = await readActivities(`${root}/reader/activities`, { Authorization: `Bearer ${await signScheduleReaderToken(secret)}` });
    const fresh = raw.map((a) => toScheduleItem(a, { includeUnlisted: true })).filter((x): x is ScheduleItem => x !== null);
    return mergeSchedule(archivedSchedule, fresh);
  } catch (error) {
    // 새 신청 사이트를 못 읽어도 지난 기수 일정은 보여 준다(13기 활동만 잠시 빠진다)
    console.warn("[schedule] reader list failed, showing archive only", { error: error instanceof Error ? error.message : error });
    return mergeSchedule(archivedSchedule, []);
  }
});

/** 오늘 이후 일정 n건. */
export async function getUpcomingSchedule(limit = 3): Promise<ScheduleItem[]> {
  const today = todayKST();
  return (await getSchedule()).filter((s) => s.date >= today).slice(0, limit);
}

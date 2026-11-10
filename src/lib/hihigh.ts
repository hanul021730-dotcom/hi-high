import "server-only";
// HI-HIGH 신청 사이트 일정 읽기 (FN-P04, FN-P12, DSGN-03 §4.4). 쓰기 없음, 실패 시 throw → 영역에서 처리.
// 2026-11-10 BL-53: 신청 사이트에서 아직 숨긴(PRIVATE) 활동까지 로드맵 · 캘린더에 보이도록, APPLY_SSO_SECRET이 있으면
// 운영진 목록(GET /admin/activities)을 서버에서 읽는다(제목 · 날짜 · 시간 · 장소 · 종류 · 모집 상태만 쓰고 신청자 정보는 없음).
// 운영진 목록을 못 읽으면 예전처럼 공개 목록(GET /activities, 공개 · 오늘 이후만)으로 대신한다.
import { cache } from "react";
import { signApplyReaderToken } from "@/lib/auth/apply-sso";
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

/** 전체 일정(날짜 오름차순). HIHIGH_API_BASE가 없으면 예시 일정. */
export const getSchedule = cache(async (): Promise<ScheduleItem[]> => {
  const { HIHIGH_API_BASE: base, APPLY_SSO_SECRET: secret } = env();
  if (!base) return seedSchedule;
  const root = base.replace(/\/$/, "");
  let items: ScheduleItem[] | null = null;
  if (secret) {
    try {
      // 토큰은 10분 칸마다 같은 값이라 fetch 캐시(10분)가 그대로 동작한다
      const raw = await readActivities(`${root}/admin/activities`, { Authorization: await signApplyReaderToken(secret) });
      items = raw.map((a) => toScheduleItem(a, { includeUnlisted: true })).filter((x): x is ScheduleItem => x !== null);
    } catch (error) {
      console.warn("[schedule] admin list failed, falling back to public", { error: error instanceof Error ? error.message : error });
    }
  }
  if (!items) {
    items = (await readActivities(`${root}/activities`)).map((a) => toScheduleItem(a)).filter((x): x is ScheduleItem => x !== null);
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? ""));
});

/** 오늘 이후 일정 n건. */
export async function getUpcomingSchedule(limit = 3): Promise<ScheduleItem[]> {
  const today = todayKST();
  return (await getSchedule()).filter((s) => s.date >= today).slice(0, limit);
}

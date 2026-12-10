// HI-HIGH 신청 사이트 GET /activities 응답 → ScheduleItem (DSGN-03 §4.4)
// 2026-11-04 실제 응답으로 확인한 필드: activityId · name · type(BUCKET | VOLUNTEER) · activityDate · startTime · place ·
// memberCapacity · confirmedCount · publicStatus(PUBLIC) · memberRecruitmentStatus(OPEN …) · memberOpenAt. 모르는 값은 passthrough로 받고 null.
import { z } from "zod";

export const HihighActivitySchema = z
  .object({
    activityId: z.string().min(1),
    name: z.string().min(1),
    activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
    startTime: z.string().optional(),
    time: z.string().optional(),
    location: z.string().optional(),
    place: z.string().optional(),
    type: z.string().optional(),
    category: z.string().optional(),
    status: z.string().optional(),
    publicStatus: z.string().optional(),
    // 활동 취소(2026-11-16, 신청 사이트 activityStatus: ACTIVE | CANCELLED). 운영진 목록에만 실려 온다
    activityStatus: z.string().optional(),
    memberRecruitmentStatus: z.string().optional(),
    memberCapacity: z.number().optional(),
    confirmedCount: z.number().optional(),
    // 기수(2026-12-10): 새 신청 사이트 읽기 목록이 활동마다 준다(지금 활동 = 지금 기수, 보관된 활동 = 그때 기수)
    season: z.number().int().min(1).max(999).optional(),
    isOpen: z.boolean().optional(),
    recruiting: z.boolean().optional(),
  })
  .passthrough();

export const HihighResponseSchema = z.object({ activities: z.array(z.unknown()) }).passthrough();

export type ScheduleKind = "봉사" | "버킷" | "기타";

export type ScheduleItem = {
  id: string;
  title: string;
  date: string;
  startTime: string | null;
  place: string | null;
  kind: ScheduleKind;
  recruiting: boolean | null;
  /** 몇 기 활동인지. 있으면 로드맵이 그 기수 탭에 넣는다(없으면 운영 설정의 현재 기수). */
  term?: number;
  /** 신청 사이트에서 아직 숨김(PRIVATE) — 운영진 목록으로만 알게 된 활동(BL-53). 신청 링크 대신 '공개 전' */
  unlisted?: true;
};

/** includeUnlisted: 운영진 목록에서 읽었을 때 숨김 활동도 '공개 전'으로 넣는다(BL-53). 공개 목록에서는 숨김을 뺀다. */
export function toScheduleItem(raw: unknown, { includeUnlisted = false }: { includeUnlisted?: boolean } = {}): ScheduleItem | null {
  const parsed = HihighActivitySchema.safeParse(raw);
  if (!parsed.success) return null;
  const a = parsed.data;
  // 취소된 활동은 열리지 않은 활동이라 캘린더 · 로드맵 어디에도 올리지 않는다(신청 기록은 신청 사이트에 남아 있음)
  if (a.activityStatus?.toUpperCase() === "CANCELLED") return null;
  // 공개가 아닌 활동(비공개 · 임시 등)은 일정에 올리지 않는다. 필드가 없으면 공개로 본다.
  const unlisted = Boolean(a.publicStatus && a.publicStatus.toUpperCase() !== "PUBLIC");
  if (unlisted && !includeUnlisted) return null;
  const typeText = `${a.type ?? ""} ${a.category ?? ""}`;
  const kind: ScheduleKind = /봉사|volunteer/i.test(typeText) ? "봉사" : /버킷|bucket/i.test(typeText) ? "버킷" : "기타";
  const statusText = (a.memberRecruitmentStatus ?? a.status ?? "").toLowerCase();
  const full = a.memberCapacity !== undefined && a.confirmedCount !== undefined && a.memberCapacity > 0 && a.confirmedCount >= a.memberCapacity;
  const recruiting =
    typeof a.recruiting === "boolean"
      ? a.recruiting
      : typeof a.isOpen === "boolean"
        ? a.isOpen
        : statusText === ""
          ? null
          : /open|모집|recruit/.test(statusText) && !/closed|마감/.test(statusText) && !full; // 상태는 OPEN이어도 정원이 찼으면 마감으로 보인다
  return {
    id: a.activityId,
    title: a.name,
    date: a.activityDate.slice(0, 10),
    startTime: a.startTime ?? a.time ?? null,
    place: a.location ?? a.place ?? null,
    kind,
    recruiting: unlisted ? null : recruiting,
    ...(unlisted ? { unlisted: true as const } : {}),
    ...(a.season !== undefined ? { term: a.season } : {}),
  };
}

/** 고정 사본(지난 기수)과 새 신청 사이트에서 읽은 일정을 하나로. 같은 id 는 새 신청 사이트 쪽을 쓴다. 날짜 · 시간 오름차순. */
export function mergeSchedule(archived: readonly ScheduleItem[], fresh: readonly ScheduleItem[]): ScheduleItem[] {
  const freshIds = new Set(fresh.map((s) => s.id));
  return [...archived.filter((s) => !freshIds.has(s.id)), ...fresh].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? ""),
  );
}

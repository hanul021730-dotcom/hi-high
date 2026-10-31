// HI-HIGH 신청 사이트 GET /activities 응답 → ScheduleItem (DSGN-03 §4.4)
// 필드 이름은 D3(index.mjs 확인) 전까지 확정이 아니다. passthrough로 받고 모르는 값은 null.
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
};

export function toScheduleItem(raw: unknown): ScheduleItem | null {
  const parsed = HihighActivitySchema.safeParse(raw);
  if (!parsed.success) return null;
  const a = parsed.data;
  const typeText = `${a.type ?? ""} ${a.category ?? ""}`;
  const kind: ScheduleKind = /봉사/.test(typeText) ? "봉사" : /버킷/.test(typeText) ? "버킷" : "기타";
  const statusText = (a.status ?? "").toLowerCase();
  const recruiting =
    typeof a.recruiting === "boolean"
      ? a.recruiting
      : typeof a.isOpen === "boolean"
        ? a.isOpen
        : statusText === ""
          ? null
          : /open|모집|recruit/.test(statusText) && !/closed|마감/.test(statusText);
  return {
    id: a.activityId,
    title: a.name,
    date: a.activityDate.slice(0, 10),
    startTime: a.startTime ?? a.time ?? null,
    place: a.location ?? a.place ?? null,
    kind,
    recruiting,
  };
}

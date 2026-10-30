// Public activity feed used by the separate HI-HIGH application site.
const PUBLIC_ACTIVITIES_API = "https://h2a6g2mjr8.execute-api.ap-northeast-2.amazonaws.com/Prod/activities";

export type ApplicationEvent = {
  id: string;
  title: string;
  date: string;
  time: string;
  place: string;
  type: string;
  status: "open" | "waitlist" | "closed";
};

export async function getApplicationSchedule(): Promise<ApplicationEvent[] | null> {
  try {
    const response = await fetch(PUBLIC_ACTIVITIES_API, { next: { revalidate: 300 }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object" || !("activities" in payload) || !Array.isArray(payload.activities)) return null;
    return payload.activities.flatMap((item: unknown) => {
      if (!item || typeof item !== "object") return [];
      const value = item as Record<string, unknown>;
      const date = String(value.activityDate ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || value.publicStatus === "PRIVATE" || value.activityStatus === "CANCELLED") return [];
      return [{
        id: String(value.activityId ?? ""),
        title: String(value.name ?? "활동"),
        date,
        time: String(value.startTime ?? ""),
        place: String(value.place ?? ""),
        type: value.type === "BUCKET" ? "버킷" : "봉사",
        status: value.memberRecruitmentStatus !== "OPEN" ? "closed" as const
          : Number(value.confirmedCount ?? 0) >= Number(value.memberCapacity ?? 0) ? "waitlist" as const : "open" as const,
      }];
    }).sort((a: ApplicationEvent, b: ApplicationEvent) => a.date.localeCompare(b.date));
  } catch {
    return null;
  }
}

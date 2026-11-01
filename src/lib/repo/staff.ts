import "server-only";
// Staff · History 탭 (FN-P07, FN-P08)
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { readTabs } from "@/lib/google/sheets";
import { HistoryRowSchema, StaffRowSchema, type HistoryItem, type Staff } from "@/lib/schemas/others";
import { seedHistory, seedStaff } from "@/lib/seed";
import { getSiteConfig } from "./config";

/** 현재 기수(current_term)와 역대 운영진. active=TRUE만. */
export const getStaff = cache(async (): Promise<{ current: Staff[]; past: Record<number, Staff[]>; currentTerm: number }> => {
  const config = await getSiteConfig();
  let all: Staff[];
  if (!isSheetsConfigured()) {
    all = seedStaff;
  } else {
    const tabs = await readTabs(["Staff"], { tags: [TAGS.staff] });
    all = [];
    for (const row of tabs["Staff"]?.rows ?? []) {
      const parsed = StaffRowSchema.safeParse(row.cells);
      if (!parsed.success) {
        console.warn("[repo:staff] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
        continue;
      }
      const r = parsed.data;
      if (!r.active) continue;
      all.push({ id: r.id, term: r.term, name: r.name, role: r.role, dept: r.dept, photoFileId: r.photo_file_id || null, intro: r.intro, order: r.order ?? 999 });
    }
  }
  const currentTerm = config.current_term || Math.max(0, ...all.map((s) => s.term));
  const sorted = [...all].sort((a, b) => a.order - b.order);
  const past: Record<number, Staff[]> = {};
  for (const s of sorted) {
    if (s.term === currentTerm) continue;
    (past[s.term] ??= []).push(s);
  }
  return { current: sorted.filter((s) => s.term === currentTerm), past, currentTerm };
});

/** 연혁(연도 내림차순, 같은 해는 order · month 순). */
export const getHistory = cache(async (): Promise<HistoryItem[]> => {
  let items: HistoryItem[];
  if (!isSheetsConfigured()) {
    items = seedHistory;
  } else {
    const tabs = await readTabs(["History"], { tags: [TAGS.history] });
    items = [];
    for (const row of tabs["History"]?.rows ?? []) {
      const parsed = HistoryRowSchema.safeParse(row.cells);
      if (!parsed.success) {
        console.warn("[repo:history] invalid row", { row: row.rowNumber, id: row.cells["id"] });
        continue;
      }
      const r = parsed.data;
      items.push({ id: r.id, year: r.year, month: r.month ?? null, title: r.title, description: r.description, order: r.order ?? 999 });
    }
  }
  return [...items].sort((a, b) => b.year - a.year || a.order - b.order || (a.month ?? 0) - (b.month ?? 0));
});

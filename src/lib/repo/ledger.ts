import "server-only";
// Ledger 탭 → 월별 회비 내역 (FN-P13). published=TRUE만 공개.
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { readTabs } from "@/lib/google/sheets";
import { LedgerRowSchema, type LedgerEntry } from "@/lib/schemas/others";
import { seedLedger } from "@/lib/seed";

const readPublished = cache(async (): Promise<LedgerEntry[]> => {
  if (!isSheetsConfigured()) return seedLedger;
  const tabs = await readTabs(["Ledger"], { tags: [TAGS.ledger] });
  const items: LedgerEntry[] = [];
  for (const row of tabs["Ledger"]?.rows ?? []) {
    const parsed = LedgerRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:ledger] invalid row", { row: row.rowNumber, month: row.cells["month"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    if (!r.published) continue;
    items.push({ month: r.month, income: r.income, expense: r.expense, balance: r.balance, reportText: r.report_text, updatedAt: r.updated_at, author: r.author });
  }
  return items.sort((a, b) => b.month.localeCompare(a.month));
});

export async function getPublishedLedgerMonths(): Promise<string[]> {
  return (await readPublished()).map((e) => e.month);
}

export async function getLedger(month: string): Promise<LedgerEntry | null> {
  return (await readPublished()).find((e) => e.month === month) ?? null;
}

export async function getLatestLedger(): Promise<LedgerEntry | null> {
  return (await readPublished())[0] ?? null;
}

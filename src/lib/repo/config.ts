import "server-only";
// Config 탭 → SiteConfig (DSGN-03 §1 getSiteConfig). 없는 키는 기본값.
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { appendRow, readTabs, updateCells } from "@/lib/google/sheets";
import { nowKST } from "@/lib/format";
import { SETTINGS_KEYS, SiteConfigSchema, type SettingsInput, type SiteConfig } from "@/lib/schemas/config";
import { seedConfig } from "@/lib/seed";

const TAB = "Config";

function fromRows(rows: { cells: Record<string, string> }[]): SiteConfig {
  const record: Record<string, string> = {};
  for (const r of rows) {
    const key = r.cells["key"]?.trim();
    if (key) record[key] = r.cells["value"] ?? "";
  }
  const parsed = SiteConfigSchema.safeParse(record);
  if (parsed.success) return parsed.data;
  console.warn("[repo:config] invalid config, using defaults for bad keys", parsed.error.issues.map((i) => i.path.join(".")));
  return SiteConfigSchema.parse({});
}

/** 사이트 설정. 같은 요청 안에서는 한 번만 읽는다. */
export const getSiteConfig = cache(async (): Promise<SiteConfig> => {
  if (!isSheetsConfigured()) return seedConfig;
  const tabs = await readTabs([TAB], { tags: [TAGS.config] });
  return fromRows(tabs[TAB]?.rows ?? []);
});

/** 운영진 설정 저장: 바뀐 키만 셀 갱신, 없는 키는 행 추가. 호출자는 requireAdmin 이후여야 한다. */
export async function saveSettings(input: SettingsInput): Promise<{ changed: string[] }> {
  if (!isSheetsConfigured()) throw new Error("시트가 연결되지 않아 저장할 수 없어요");
  const tabs = await readTabs([TAB]);
  const tab = tabs[TAB];
  if (!tab || !tab.header.includes("key") || !tab.header.includes("value")) throw new Error("Config 탭에 key · value 열이 없어요");
  const byKey = new Map(tab.rows.map((r) => [r.cells["key"]?.trim() ?? "", r]));
  const updates: Parameters<typeof updateCells>[1] = [];
  const appends: Record<string, string>[] = [];
  const changed: string[] = [];
  for (const key of SETTINGS_KEYS) {
    const raw = input[key];
    const value = typeof raw === "boolean" ? (raw ? "TRUE" : "FALSE") : String(raw ?? "");
    const row = byKey.get(key);
    if (row) {
      if ((row.cells["value"] ?? "") !== value) {
        updates.push({ tab: TAB, rowNumber: row.rowNumber, column: "value", value });
        changed.push(key);
      }
    } else {
      appends.push({ key, value, description: `사이트 설정에서 추가됨 ${nowKST()}` });
      changed.push(key);
    }
  }
  await updateCells({ [TAB]: tab.header }, updates);
  for (const record of appends) await appendRow(TAB, tab.header, record);
  return { changed };
}

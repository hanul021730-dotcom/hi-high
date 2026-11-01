import "server-only";
// Templates 탭 → 자료함 (FN-A08). 운영진 전용, 캐시 없음.
import { isSheetsConfigured } from "@/lib/env";
import { readTabs } from "@/lib/google/sheets";
import { TemplateRowSchema, type TemplateItem } from "@/lib/schemas/others";
import { seedTemplates } from "@/lib/seed";

export async function getTemplates(): Promise<TemplateItem[]> {
  if (!isSheetsConfigured()) return seedTemplates;
  const tabs = await readTabs(["Templates"]);
  const items: TemplateItem[] = [];
  for (const row of tabs["Templates"]?.rows ?? []) {
    const parsed = TemplateRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:templates] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    if (r.archived) continue;
    items.push({ id: r.id, category: r.category, title: r.title, description: r.description, kind: r.kind, url: r.url, copyUrl: r.copy_url || null, ownerDept: r.owner_dept, order: r.order ?? 999 });
  }
  return items.sort((a, b) => a.category.localeCompare(b.category, "ko") || a.order - b.order);
}

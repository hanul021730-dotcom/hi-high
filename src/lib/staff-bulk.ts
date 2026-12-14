// FN-A16 임원진 한 번에 추가 (BL-57) — 2026-12-14 중복 방지.
// [한 번에 저장]을 여러 번 누르거나(저장 중 다시 클릭 · Enter) 오래된 화면에서 다시 보내면 id 없는 줄이 매번 새로 추가돼
// 같은 기수 · 직책 · 이름이 3줄씩 생겼다. id가 없는 줄도 같은 기수에 같은 직책 · 이름이 이미 있으면 그 사람으로 보고 수정한다.
// 한 번 보낸 표 안에서 같은 직책 · 이름이 두 번 나오면 첫 줄만 쓴다.

type Existing = { id: string; term: number; role: string; name: string };
type Row = { id?: string; role: string; name: string };

const norm = (s: string) => s.normalize("NFC").replace(/\s+/g, "").toLowerCase();
const key = (role: string, name: string) => `${norm(role)}|${norm(name)}`;

/** 줄마다 쓸 id를 정한다: 원래 id → 같은 기수에 같은 직책 · 이름인 기존 사람 → 없으면 null(새로 추가). 표 안 중복은 skip. */
export function matchStaffBulkRows<R extends Row>(term: number, rows: readonly R[], existing: readonly Existing[]): { row: R; id: string | null }[] {
  const byKey = new Map<string, string>();
  for (const s of existing) if (s.term === term && !byKey.has(key(s.role, s.name))) byKey.set(key(s.role, s.name), s.id);
  const seen = new Set<string>();
  const out: { row: R; id: string | null }[] = [];
  for (const row of rows) {
    if (!row.name.trim()) continue;
    const id = row.id || byKey.get(key(row.role, row.name)) || null;
    const k = id ?? `new:${key(row.role, row.name)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ row, id });
  }
  return out;
}

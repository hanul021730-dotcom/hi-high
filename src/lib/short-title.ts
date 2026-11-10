// SCR-P05 로드맵 우주 지도(FN-P12a): 별자리에 쓰는 짧은 활동명. 원래 이름은 바꾸지 않고(카드 · 목록에 그대로), 표시용 이름만 만든다.
// 규칙: 괄호 속 덧붙임을 빼고 → 그래도 길면 같은 뜻의 짧은 말(페스티벌 → 축제) · 꾸밈말(안전관리 · 보조)을 덜고
//       → 뒤쪽 핵심어부터 LIMIT 글자(띄어쓰기 제외) 안에서 가장 길게. 같은 달에 같은 짧은 이름이 생기면 앞말을 하나씩 되살려 구분한다.
// 시트 short_title이 있으면 그것을 그대로 쓴다.

const LIMIT = 7;
const SAME_MEANING: Record<string, string> = { 페스티벌: "축제" };
const FILLER = new Set(["안전관리", "보조"]);
/** 이 말로 시작하면 무슨 활동인지 모호하다: 앞말을 하나 더 남긴다("친목조 이벤트 시작" → "이벤트 시작"이 아니라 그대로) */
const VAGUE = new Set(["이벤트", "행사", "활동", "봉사", "버킷", "시작"]);

const length = (words: string[]) => words.join("").length;
const clean = (title: string) =>
  title
    .replace(/\s*[(（[][^)）\]]*[)）\]]\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** 줄이는 데 쓸 낱말들(앞 → 뒤) */
function words(title: string): string[] {
  return clean(title)
    .split(" ")
    .map((w) => SAME_MEANING[w] ?? w)
    .filter((w) => !FILLER.has(w));
}

/** 뒤쪽 낱말 n개 */
const tail = (list: string[], n: number) => list.slice(Math.max(0, list.length - n)).join(" ");

/** 한 이름만 줄일 때(같은 달 비교 없음) */
export function shortTitle(title: string): string {
  const cleaned = clean(title) || title;
  if (cleaned.replace(/\s/g, "").length <= LIMIT) return cleaned;
  const list = words(title);
  if (list.length === 0) return cleaned;
  if (length(list) <= LIMIT) return list.join(" ");
  // 뒤에서부터 LIMIT 안에 드는 가장 긴 묶음(낱말 둘 이상이 되도록)
  for (let n = list.length - 1; n >= 2; n--) {
    if (length(list.slice(list.length - n)) > LIMIT) continue;
    return VAGUE.has(list[list.length - n]!) && n < list.length ? tail(list, n + 1) : tail(list, n);
  }
  return list.length >= 2 ? tail(list, 2) : list[0]!;
}

/** 같은 달 활동끼리: 짧은 이름이 겹치면 구분되는 앞말을 남긴다. 시트에서 정한 이름(fixed)은 그대로 */
export function shortTitles(items: readonly { id: string; title: string; fixed?: string }[]): Map<string, string> {
  const out = new Map<string, string>();
  const pending = items.map((it) => ({ ...it, list: words(it.title), n: 0, name: it.fixed || shortTitle(it.title) }));
  for (const p of pending) p.n = p.fixed ? Infinity : p.name.split(" ").length;
  for (let round = 0; round < 6; round++) {
    const seen = new Map<string, typeof pending>();
    for (const p of pending) seen.set(p.name, [...(seen.get(p.name) ?? []), p]);
    let changed = false;
    for (const group of seen.values()) {
      if (group.length < 2) continue;
      for (const p of group) {
        if (p.fixed || p.n >= p.list.length) continue;
        p.n += 1;
        p.name = tail(p.list, p.n);
        changed = true;
      }
    }
    if (!changed) break;
  }
  // 그래도 겹치면 원래 이름(괄호만 뺀)으로
  const counts = new Map<string, number>();
  for (const p of pending) counts.set(p.name, (counts.get(p.name) ?? 0) + 1);
  for (const p of pending) out.set(p.id, (counts.get(p.name) ?? 0) > 1 && !p.fixed ? clean(p.title) || p.title : p.name);
  return out;
}

// SCR-P05 로드맵 우주 지도(FN-P12a) 배치 계산. 순수 함수(브라우저 · 서버 어디서나, 테스트 가능).
// 기수 = 우주 구역, 월 = 별자리(느슨한 무리), 활동 = 별 하나. 은하처럼 완만하게 휘는 흐름을 따라 시간순(왼쪽 → 오른쪽).
// 안정성: x는 "첫 달부터 몇 달째인가"와 기수 번호로만 정하고(무리 순번을 쓰지 않음), 무리 안 자리는 활동 id의 해시로 정한다.
// 겹침은 id 순서대로 놓으면서 "먼저 놓인 별"만 피해 가므로, 새 활동(보통 더 큰 id)이 생겨도 기존 별은 제자리다.
// 시트 star_x · star_y(offset)가 있으면 자동 자리에 더해 보정한다.

export type StarStatus = "past" | "upcoming";

export type StarInput = {
  id: string;
  term: number;
  start: string; // YYYY-MM-DD
  end: string | null;
  title: string;
  kind: string;
  major: boolean;
  status: StarStatus;
  offset?: { x: number; y: number };
};

export type PlacedStar<T extends StarInput = StarInput> = T & { x: number; y: number; month: string; cluster: string; order: number };
export type StarCluster = { key: string; term: number; month: string; x: number; y: number; order: number };
export type StarZone = { term: number; x0: number; x1: number; y0: number; y1: number; cx: number; cy: number };
export type StarLine = { from: string; to: string };
export type StarMap<T extends StarInput = StarInput> = { stars: PlacedStar<T>[]; clusters: StarCluster[]; zones: StarZone[]; lines: StarLine[]; width: number; height: number };

export const MAP = {
  height: 1000,
  monthWidth: 240, // 한 달이 차지하는 가로 길이
  termGap: 260, // 기수가 바뀔 때 더 띄우는 거리
  padX: 360,
  wave: 150, // 흐름이 위아래로 휘는 정도
  minGap: 60, // 일반 별 사이 최소 거리(모바일 터치 간격)
  majorGap: 88, // 주요 별 둘레 최소 거리
} as const;

/** 문자열 → 0 ~ 1 사이 고정 값(같은 id면 늘 같은 값). FNV-1a. */
export function hash01(text: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

const monthIndex = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return (y ?? 0) * 12 + ((m ?? 1) - 1);
};

/** 흐름의 세로 위치(완만한 두 겹 물결) */
export function flowY(x: number): number {
  return MAP.height / 2 + MAP.wave * Math.sin(x / 1150) + MAP.wave * 0.38 * Math.sin(x / 470 + 1.3);
}

export function buildStarMap<T extends StarInput>(input: readonly T[]): StarMap<T> {
  if (input.length === 0) return { stars: [], clusters: [], zones: [], lines: [], width: MAP.padX * 2, height: MAP.height };
  const items = [...input].sort((a, b) => a.term - b.term || a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
  const firstMonth = Math.min(...items.map((i) => monthIndex(i.start.slice(0, 7))));
  const firstTerm = Math.min(...items.map((i) => i.term));

  // 무리(기수 · 달)
  const clusterMap = new Map<string, StarCluster & { members: T[] }>();
  for (const item of items) {
    const month = item.start.slice(0, 7);
    const key = `${item.term}:${month}`;
    let c = clusterMap.get(key);
    if (!c) {
      const x = MAP.padX + (monthIndex(month) - firstMonth) * MAP.monthWidth + (item.term - firstTerm) * MAP.termGap;
      c = { key, term: item.term, month, x, y: flowY(x), order: 0, members: [] };
      clusterMap.set(key, c);
    }
    c.members.push(item);
  }
  const clusters = [...clusterMap.values()].sort((a, b) => a.term - b.term || a.month.localeCompare(b.month));
  clusters.forEach((c, i) => (c.order = i));

  // 별 놓기: id 순서대로, 먼저 놓인 별만 피한다
  const placed: PlacedStar<T>[] = [];
  const byId = [...items].sort((a, b) => a.id.localeCompare(b.id));
  for (const item of byId) {
    const c = clusterMap.get(`${item.term}:${item.start.slice(0, 7)}`)!;
    const spread = 120; // 무리 크기와 상관없이 고정(별이 늘어도 기존 별 자리가 바뀌지 않게). 붐비면 겹침 피하기가 밀어낸다
    const angle = hash01(item.id, 1) * Math.PI * 2;
    const radius = (0.35 + 0.65 * hash01(item.id, 2)) * spread;
    const clampY = (v: number) => Math.min(MAP.height - 60, Math.max(60, v));
    const free = (px: number, py: number) => placed.every((o) => Math.hypot(px - o.x, py - o.y) >= (item.major || o.major ? MAP.majorGap : MAP.minGap));
    let x = c.x + Math.cos(angle) * radius + (item.offset?.x ?? 0);
    let y = clampY(c.y + Math.sin(angle) * radius * 0.8 + (item.offset?.y ?? 0));
    if (!item.offset && !free(x, y)) {
      // 해시 자리에서 시작해 나선으로 조금씩 넓혀 가며 처음 비는 자리(결정적)
      for (let k = 1; k < 400; k++) {
        const a = angle + k * 0.62;
        const r = radius + k * 6;
        const cx = c.x + Math.cos(a) * r;
        const cy = clampY(c.y + Math.sin(a) * r * 0.8);
        if (free(cx, cy)) {
          x = cx;
          y = cy;
          break;
        }
      }
    }
    placed.push({ ...item, x, y, month: c.month, cluster: c.key, order: c.order });
  }
  const stars = placed.sort((a, b) => a.term - b.term || a.start.localeCompare(b.start) || a.id.localeCompare(b.id));

  // 별자리 선: 같은 무리 안에서 날짜순으로 이웃한 별 일부만(가까운 것만)
  const lines: StarLine[] = [];
  for (const c of clusters) {
    const members = stars.filter((s) => s.cluster === c.key);
    for (let i = 0; i + 1 < members.length; i++) {
      const a = members[i]!;
      const b = members[i + 1]!;
      if (hash01(a.id + b.id, 3) < 0.28) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > 190) continue;
      lines.push({ from: a.id, to: b.id });
    }
  }

  // 구역(기수)
  const zones: StarZone[] = [];
  for (const term of [...new Set(stars.map((s) => s.term))]) {
    const own = stars.filter((s) => s.term === term);
    const x0 = Math.min(...own.map((s) => s.x)) - 120;
    const x1 = Math.max(...own.map((s) => s.x)) + 120;
    const y0 = Math.min(...own.map((s) => s.y)) - 120;
    const y1 = Math.max(...own.map((s) => s.y)) + 120;
    zones.push({ term, x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
  }

  const width = Math.max(...stars.map((s) => s.x)) + MAP.padX;
  return { stars, clusters: clusters.map((c) => ({ key: c.key, term: c.term, month: c.month, x: c.x, y: c.y, order: c.order })), zones, lines, width, height: MAP.height };
}

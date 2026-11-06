// SCR-P05 로드맵 우주 지도(FN-P12a) 배치 계산. 순수 함수(브라우저 · 서버 어디서나, 테스트 가능).
// 기수 = 우주 구역, 월 = 별자리(느슨한 무리), 활동 = 별 하나. 은하처럼 완만하게 휘는 흐름을 따라 시간순(왼쪽 → 오른쪽).
// 한 달은 폭 monthWidth의 세로 칸 안에 모인다(월별로 읽히도록: 화면 위 월 눈금 아래에 그 달 별자리가 놓임).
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
/** x: 그 달 칸 가운데. labelX: 월 눈금 자리(= x) · labelY: 그 달 가장 위 별 */
export type StarCluster = { key: string; term: number; month: string; x: number; y: number; order: number; labelX: number; labelY: number };
/** x0 ~ x1: 그 기수 달 칸들의 양 끝. labelX · labelY: 구역 왼쪽 위 */
export type StarZone = { term: number; x0: number; x1: number; y0: number; y1: number; cx: number; cy: number; labelX: number; labelY: number };
export type StarLine = { from: string; to: string };
/** 월 눈금: 기수마다 첫 달 ~ 마지막 달(활동이 없는 달도 칸은 있다 → 달력처럼 읽힘) */
export type StarTick = { key: string; term: number; month: string; x: number; empty: boolean };
export type StarMap<T extends StarInput = StarInput> = { stars: PlacedStar<T>[]; clusters: StarCluster[]; zones: StarZone[]; lines: StarLine[]; ticks: StarTick[]; width: number; height: number };

export const MAP = {
  height: 1100,
  monthWidth: 520, // 한 달 칸의 가로 길이(기본 배율 1에서 데스크톱 한 화면에 2~3개월)
  termGap: 400, // 기수가 바뀔 때 더 띄우는 거리(같은 달이 두 기수에 걸쳐도 칸이 겹치지 않게)
  padX: 420,
  wave: 120, // 흐름이 위아래로 휘는 정도(달마다 높이가 달라 보이되, 2~3개월이 한 화면 높이에 들어오게)
  minGap: 70, // 일반 별 사이 최소 거리(이름 · 모바일 터치 간격)
  majorGap: 104, // 주요 별 둘레 최소 거리(이름이 늘 보이므로 더 넓게)
} as const;
/** 별이 자기 달 칸 가운데에서 벗어날 수 있는 가로 거리 */
const COLUMN = MAP.monthWidth * 0.4;
/** 칸 밖으로 나간 거리는 거울처럼 접어 칸(-COLUMN ~ COLUMN) 안으로 */
const fold = (v: number) => {
  const t = (((v + COLUMN) % (4 * COLUMN)) + 4 * COLUMN) % (4 * COLUMN);
  return t < 2 * COLUMN ? t - COLUMN : 3 * COLUMN - t;
};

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
  return MAP.height / 2 + MAP.wave * Math.sin(x / 2600) + MAP.wave * 0.45 * Math.sin(x / 1100 + 1.3);
}

export function buildStarMap<T extends StarInput>(input: readonly T[]): StarMap<T> {
  if (input.length === 0) return { stars: [], clusters: [], zones: [], lines: [], ticks: [], width: MAP.padX * 2, height: MAP.height };
  const items = [...input].sort((a, b) => a.term - b.term || a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
  const firstMonth = Math.min(...items.map((i) => monthIndex(i.start.slice(0, 7))));
  const firstTerm = Math.min(...items.map((i) => i.term));
  const columnX = (month: string, term: number) => MAP.padX + (monthIndex(month) - firstMonth) * MAP.monthWidth + (term - firstTerm) * MAP.termGap;

  // 무리(기수 · 달)
  const clusterMap = new Map<string, StarCluster & { members: T[] }>();
  for (const item of items) {
    const month = item.start.slice(0, 7);
    const key = `${item.term}:${month}`;
    let c = clusterMap.get(key);
    if (!c) {
      const x = columnX(month, item.term);
      // 무리 가운데: 은하 흐름 위에서 위아래로 조금씩 벗어나게(무리마다 다른 높이)
      const y = flowY(x) + (hash01(key, 7) - 0.5) * 140;
      c = { key, term: item.term, month, x, y, order: 0, labelX: x, labelY: y, members: [] };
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
    // 무리 모양: 무리마다 다른 기울기 · 길쭉함 · 넓이(달 이름으로 정해져 별 수와 상관없음 → 별이 늘어도 기존 별 자리 그대로)
    const tilt = hash01(c.key, 8) * Math.PI;
    const stretch = 0.8 + hash01(c.key, 9) * 0.7;
    const spread = 120 + hash01(c.key, 10) * 60;
    const shape = (a: number, r: number) => {
      const lx = Math.cos(a) * r * stretch;
      const ly = (Math.sin(a) * r) / Math.sqrt(stretch);
      // 자기 달 칸을 넘지 않게(넘치는 쪽은 칸 안으로 접는다)
      return { dx: fold(lx * Math.cos(tilt) - ly * Math.sin(tilt)), dy: lx * Math.sin(tilt) + ly * Math.cos(tilt) };
    };
    const angle = hash01(item.id, 1) * Math.PI * 2;
    const radius = Math.sqrt(hash01(item.id, 2)) * spread;
    const clampY = (v: number) => Math.min(MAP.height - 60, Math.max(60, v));
    const free = (px: number, py: number) => placed.every((o) => Math.hypot(px - o.x, py - o.y) >= (item.major || o.major ? MAP.majorGap : MAP.minGap));
    const first = shape(angle, radius);
    let x = c.x + first.dx + (item.offset?.x ?? 0);
    let y = clampY(c.y + first.dy + (item.offset?.y ?? 0));
    if (!item.offset && !free(x, y)) {
      // 해시 자리에서 시작해 나선으로 조금씩 넓혀 가며 처음 비는 자리(결정적)
      for (let k = 1; k < 400; k++) {
        const d = shape(angle + k * 0.62, radius + k * 3);
        const cx = c.x + d.dx; // (dx는 이미 칸 안)
        const cy = clampY(c.y + d.dy);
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

  // 별자리 선: 무리마다 가까운 별끼리 잇는 최소 연결(가지) 중 일부만 — 모든 별을 잇지 않는다
  const lines: StarLine[] = [];
  for (const c of clusters) {
    const members = stars.filter((s) => s.cluster === c.key);
    if (members.length < 2) continue;
    const inTree = [members[0]!];
    const rest = members.slice(1);
    while (rest.length) {
      let best = { i: 0, from: inTree[0]!, d: Infinity };
      rest.forEach((m, i) => {
        for (const t of inTree) {
          const d = Math.hypot(m.x - t.x, m.y - t.y);
          if (d < best.d) best = { i, from: t, d };
        }
      });
      const next = rest.splice(best.i, 1)[0]!;
      inTree.push(next);
      if (best.d <= 240 && hash01(best.from.id + next.id, 3) > 0.3) lines.push({ from: best.from.id, to: next.id });
    }
  }
  // 월 눈금 자리: 그 달 칸 가운데(화면 위 눈금 줄에 놓인다). labelY는 그 달 가장 위 별
  for (const c of clusters) {
    const members = stars.filter((s) => s.cluster === c.key);
    c.labelX = c.x;
    c.labelY = Math.min(...members.map((m) => m.y));
  }

  // 구역(기수)
  const zones: StarZone[] = [];
  for (const term of [...new Set(stars.map((s) => s.term))]) {
    const own = stars.filter((s) => s.term === term);
    const months = clusters.filter((c) => c.term === term);
    const x0 = Math.min(...months.map((c) => c.x)) - MAP.monthWidth / 2;
    const x1 = Math.max(...months.map((c) => c.x)) + MAP.monthWidth / 2;
    const y0 = Math.min(...own.map((s) => s.y)) - 120;
    const y1 = Math.max(...own.map((s) => s.y)) + 120;
    zones.push({ term, x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, labelX: x0, labelY: y0 });
  }

  const ticks: StarTick[] = [];
  for (const term of zones.map((z) => z.term)) {
    const own = clusters.filter((c) => c.term === term).map((c) => monthIndex(c.month));
    for (let m = Math.min(...own); m <= Math.max(...own); m++) {
      const month = `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}`;
      ticks.push({ key: `${term}:${month}`, term, month, x: columnX(month, term), empty: !clusterMap.has(`${term}:${month}`) });
    }
  }

  const width = Math.max(...stars.map((s) => s.x)) + MAP.padX;
  return { stars, clusters: clusters.map((c) => ({ key: c.key, term: c.term, month: c.month, x: c.x, y: c.y, order: c.order, labelX: c.labelX, labelY: c.labelY })), zones, lines, ticks, width, height: MAP.height };
}

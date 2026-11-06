// SCR-P05 로드맵 우주 지도(FN-P12a) 배치 계산. 순수 함수(브라우저 · 서버 어디서나, 테스트 가능).
// 기수 = 우주 구역(한 줄), 월 = 별자리(한 칸), 활동 = 별 하나.
// 두 단계로 나눈다:
//   1) buildStarMap: 별자리 안에서 별이 놓일 자리(달 칸 가운데 기준 lx · ly). 활동 id의 해시로 정하고,
//      같은 달에서 "먼저 놓인 별"(id 순)만 피해 가므로 새 활동이 생겨도 기존 별은 제자리다.
//   2) layoutGrid: 달 칸을 화면 비율에 맞는 바둑판으로 놓는다(기수마다 새 줄, 한 줄에 cols칸, 활동이 없는 달도 칸은 둔다).
//      칸 자리가 바뀌어도 별자리 모양(칸 안 자리)은 그대로다.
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

/** 별 크기 단계: 1 = 주요 행사(큰 별), 2 = 봉사 · 면접 · 부서(중간 별), 3 = 그 밖의 활동(작은 별) */
export type StarTier = 1 | 2 | 3;
export type PlacedStar<T extends StarInput = StarInput> = T & { lx: number; ly: number; month: string; cluster: string; order: number; tier: StarTier };
/** 별자리(기수 · 달). order: 기수 · 달 순서 */
export type StarCluster = { key: string; term: number; month: string; order: number };
export type StarLine = { from: string; to: string };
/** 기수마다 첫 달 ~ 마지막 달(활동이 없는 달 포함) */
export type StarTerm = { term: number; months: string[] };
export type StarMap<T extends StarInput = StarInput> = { stars: PlacedStar<T>[]; clusters: StarCluster[]; terms: StarTerm[]; lines: StarLine[] };

export const MAP = {
  cellW: 520, // 달 칸 가로
  cellH: 470, // 달 칸 세로
  termGap: 120, // 기수 줄 사이 더 띄우는 거리(기수 이름 자리)
  pad: 140,
  minGap: 66, // 같은 달 별 사이 최소 거리(이름 · 모바일 터치 간격)
  majorGap: 96, // 주요 별 둘레 최소 거리
} as const;
/** 별이 칸 가운데에서 벗어날 수 있는 거리(칸을 넘지 않게) */
const REACH_X = MAP.cellW * 0.38;
const REACH_Y = MAP.cellH * 0.34;
const MIDDLE_KINDS = ["봉사", "면접", "부서"];

/** 문자열 → 0 ~ 1 사이 고정 값(같은 id면 늘 같은 값). FNV-1a. */
export function hash01(text: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

export const monthIndex = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return (y ?? 0) * 12 + ((m ?? 1) - 1);
};
const monthOf = (n: number) => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
/** 칸 밖으로 나간 거리는 거울처럼 접어 칸(-r ~ r) 안으로 */
const fold = (v: number, r: number) => {
  const t = (((v + r) % (4 * r)) + 4 * r) % (4 * r);
  return t < 2 * r ? t - r : 3 * r - t;
};
export const tierOf = (s: Pick<StarInput, "major" | "kind">): StarTier => (s.major ? 1 : MIDDLE_KINDS.includes(s.kind) ? 2 : 3);

export function buildStarMap<T extends StarInput>(input: readonly T[]): StarMap<T> {
  if (input.length === 0) return { stars: [], clusters: [], terms: [], lines: [] };
  const items = [...input].sort((a, b) => a.term - b.term || a.start.localeCompare(b.start) || a.id.localeCompare(b.id));

  const clusterMap = new Map<string, StarCluster>();
  for (const item of items) {
    const month = item.start.slice(0, 7);
    const key = `${item.term}:${month}`;
    if (!clusterMap.has(key)) clusterMap.set(key, { key, term: item.term, month, order: 0 });
  }
  const clusters = [...clusterMap.values()].sort((a, b) => a.term - b.term || a.month.localeCompare(b.month));
  clusters.forEach((c, i) => (c.order = i));

  // 별 놓기: id 순서대로, 같은 달에서 먼저 놓인 별만 피한다
  const placed: PlacedStar<T>[] = [];
  for (const item of [...items].sort((a, b) => a.id.localeCompare(b.id))) {
    const c = clusterMap.get(`${item.term}:${item.start.slice(0, 7)}`)!;
    // 별자리 모양: 달마다 다른 기울기 · 길쭉함 · 넓이(달 이름으로 정해져 별 수와 상관없음)
    const tilt = hash01(c.key, 8) * Math.PI;
    const stretch = 0.8 + hash01(c.key, 9) * 0.7;
    const spread = 110 + hash01(c.key, 10) * 60;
    const shape = (a: number, r: number) => {
      const lx = Math.cos(a) * r * stretch;
      const ly = (Math.sin(a) * r) / Math.sqrt(stretch);
      return { dx: fold(lx * Math.cos(tilt) - ly * Math.sin(tilt), REACH_X), dy: fold(lx * Math.sin(tilt) + ly * Math.cos(tilt), REACH_Y) };
    };
    const same = placed.filter((o) => o.cluster === c.key);
    const free = (px: number, py: number) => same.every((o) => Math.hypot(px - o.lx, py - o.ly) >= (item.major || o.major ? MAP.majorGap : MAP.minGap));
    const angle = hash01(item.id, 1) * Math.PI * 2;
    const radius = Math.sqrt(hash01(item.id, 2)) * spread;
    let { dx, dy } = shape(angle, radius);
    if (item.offset) {
      dx += item.offset.x;
      dy += item.offset.y;
    } else if (!free(dx, dy)) {
      // 해시 자리에서 시작해 나선으로 조금씩 넓혀 가며 처음 비는 자리(결정적)
      for (let k = 1; k < 600; k++) {
        const d = shape(angle + k * 0.62, radius + k * 2.5);
        if (free(d.dx, d.dy)) {
          dx = d.dx;
          dy = d.dy;
          break;
        }
      }
    }
    placed.push({ ...item, lx: dx, ly: dy, month: c.month, cluster: c.key, order: c.order, tier: tierOf(item) });
  }
  const stars = placed.sort((a, b) => a.term - b.term || a.start.localeCompare(b.start) || a.id.localeCompare(b.id));

  // 별자리 선: 달마다 가까운 별끼리 잇는 최소 연결(가지) 중 일부만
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
          const d = Math.hypot(m.lx - t.lx, m.ly - t.ly);
          if (d < best.d) best = { i, from: t, d };
        }
      });
      const next = rest.splice(best.i, 1)[0]!;
      inTree.push(next);
      if (best.d <= 220 && hash01(best.from.id + next.id, 3) > 0.3) lines.push({ from: best.from.id, to: next.id });
    }
  }

  const terms: StarTerm[] = [...new Set(clusters.map((c) => c.term))].map((term) => {
    const own = clusters.filter((c) => c.term === term).map((c) => monthIndex(c.month));
    const months: string[] = [];
    for (let m = Math.min(...own); m <= Math.max(...own); m++) months.push(monthOf(m));
    return { term, months };
  });
  return { stars, clusters, terms, lines };
}

/** 바둑판 배치 결과: 달 칸 가운데(cells), 기수 이름 자리(termAt), 전체 크기 */
export type GridLayout = {
  cols: number;
  cells: Map<string, { x: number; y: number }>;
  termAt: Map<number, { x: number; y: number }>;
  width: number;
  height: number;
};

/** 달 칸을 바둑판으로: 기수마다 새 줄, 한 줄에 cols칸(달력처럼 빈 달도 칸 차지) */
export function layoutGrid(map: Pick<StarMap, "terms">, cols: number): GridLayout {
  const cells = new Map<string, { x: number; y: number }>();
  const termAt = new Map<number, { x: number; y: number }>();
  let maxCols = 1;
  let y0 = MAP.pad;
  for (const t of map.terms) {
    y0 += MAP.termGap; // 기수 이름 자리
    termAt.set(t.term, { x: MAP.pad + 24, y: y0 - MAP.termGap * 0.35 });
    t.months.forEach((month, i) => {
      const col = i % cols;
      const r = Math.floor(i / cols);
      maxCols = Math.max(maxCols, col + 1);
      const key = `${t.term}:${month}`;
      // 칸마다 조금씩 다른 높이(가지런한 표처럼 보이지 않게)
      cells.set(key, { x: MAP.pad + col * MAP.cellW + MAP.cellW / 2, y: y0 + r * MAP.cellH + MAP.cellH / 2 + (hash01(key, 7) - 0.5) * 50 });
    });
    const rows = Math.ceil(t.months.length / cols);
    y0 += rows * MAP.cellH;
  }
  return { cols, cells, termAt, width: MAP.pad * 2 + maxCols * MAP.cellW, height: y0 + MAP.pad * 0.6 };
}

/** 화면 비율에 가장 크게 들어오는 칸 수 */
export function bestCols(map: Pick<StarMap, "terms">, viewW: number, viewH: number): number {
  const most = Math.max(1, ...map.terms.map((t) => t.months.length));
  let best = { cols: 1, s: 0 };
  for (let c = 1; c <= most; c++) {
    const g = layoutGrid(map, c);
    const s = Math.min(viewW / g.width, viewH / g.height);
    if (s > best.s + 1e-6) best = { cols: c, s };
  }
  return best.cols;
}

/**
 * 전체 보기 별무리 안 자리(입체, 단위 타원체: 가로 1 · 세로 0.55 · 앞뒤 0.85).
 * 활동 id로만 정해져 새로고침 · 새 활동에도 기존 별은 제자리. 가운데(대표 별 자리)는 비워 두고 적당히 퍼지게 한다.
 */
export function point3d(id: string): { x: number; y: number; z: number } {
  const u = hash01(id, 21) * 2 - 1;
  const phi = hash01(id, 22) * Math.PI * 2;
  const r = 0.36 + 0.64 * Math.sqrt(hash01(id, 23));
  const ring = Math.sqrt(1 - u * u);
  return { x: r * ring * Math.cos(phi), y: r * u * 0.55, z: r * ring * Math.sin(phi) * 0.85 };
}


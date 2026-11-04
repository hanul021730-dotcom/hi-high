// SCR-P03 캐러셀 배치 수식 (FN-P09a). 순수 함수 — 컴포넌트와 테스트가 같이 쓴다.
// 숫자를 바꾸면 docs/01_기획/03_기능명세서.md FN-P09a "배치" 행도 같이 고친다.

export const FOCUS_SCALE = 1.12; // 가운데 카드
export const HOVER_SCALE = 1.42; // 호버로 한 번 더 커질 때
export const SCALE_STEP = 0.2; // 거리 1당 줄어드는 비율
export const MIN_SCALE = 0.5;
export const ROTATE_PER_STEP = 26; // deg
export const ROTATE_MAX = 48;
export const DROP_PER_STEP2 = 16; // 16·d² px 아래로
export const DROP_MAX = 120;
export const HOVER_SHIFT = -170; // 확대 + 설명이 함께 가운데 오도록 무대를 왼쪽으로
export const PUSH_RIGHT = 110; // 확대될 때 오른쪽 이웃을 설명 자리만큼 더
export const PUSH_LEFT = 40;
export const CARD_WIDTH = 250;
export const CARD_MAX_RATIO = 0.72; // 무대 폭 대비 카드 최대 폭
export const DESC_WIDTH = 320;
export const DESC_GAP = 28;
export const WINDOW = 6; // DOM에는 가운데 ±WINDOW만 둔다(가상화)
export const WRAP_MIN = 5; // 이 장수부터 양 끝이 이어진다

/** 0 ≤ 결과 < n */
export function normalizeIndex(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/** i − pos 거리. 5장 이상이면 양 끝이 이어지도록 [−n/2, n/2]로 접는다. */
export function wrapDistance(i: number, pos: number, n: number): number {
  let d = i - pos;
  if (n >= WRAP_MIN) {
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
  }
  return d;
}

/** target으로 갈 때 짧은 쪽으로 돌도록 pos를 n만큼 당긴다(5장 이상일 때만). */
export function nearestPos(pos: number, target: number, n: number): number {
  if (n < WRAP_MIN) return pos;
  return Math.abs(target - pos) > n / 2 ? pos + Math.sign(target - pos) * n : pos;
}

export type CardStyle = { transform: string; filter: string; opacity: string; zIndex: string };

/**
 * 거리 d(가운데 0, 오른쪽 양수)에 따른 카드 스타일.
 * hovered = 어떤 카드가 호버로 확대된 상태, isHovered = 이 카드가 그 카드.
 */
export function cardStyle(d: number, opts: { spacing: number; hovered: boolean; isHovered: boolean }): CardStyle {
  const a = Math.abs(d);
  const s = Math.sign(d);
  const x = s * (Math.min(a, 1) * opts.spacing + Math.max(a - 1, 0) * opts.spacing * 0.62);
  const shift = opts.hovered ? HOVER_SHIFT : 0;
  const scale = opts.isHovered ? HOVER_SCALE : Math.max(MIN_SCALE, FOCUS_SCALE - a * SCALE_STEP);
  const y = Math.min(a * a * DROP_PER_STEP2, DROP_MAX);
  const rot = -Math.max(-ROTATE_MAX, Math.min(ROTATE_MAX, d * ROTATE_PER_STEP));
  const dim = opts.hovered && !opts.isHovered;
  const push = dim ? s * (s > 0 ? PUSH_RIGHT : PUSH_LEFT) : 0;
  return {
    transform: `translate3d(${round(x + shift + push)}px, ${round(y)}px, ${round(-a * 150)}px) rotateY(${round(rot)}deg) scale(${round(scale)})`,
    filter: `blur(${round(Math.min(a * 2.2, 6) + (dim ? 1.5 : 0))}px) brightness(${round(1 - Math.min(a * 0.12, 0.45) - (dim ? 0.12 : 0))})`,
    opacity: a > 3.2 ? "0" : String(round(Math.max(0.2, 1 - a * 0.22))),
    zIndex: String(100 - Math.round(a * 10)),
  };
}

/** 카드 사이 간격(px). 좁은 무대는 촘촘하게. */
export function spacingFor(stageWidth: number): number {
  return stageWidth < 520 ? 150 : 215;
}

/** 호버 설명 카드의 left(px): 확대된 가운데 사진의 오른쪽 가장자리 + 여백. */
export function descLeft(stageWidth: number): number {
  const cardW = Math.min(CARD_WIDTH, stageWidth * CARD_MAX_RATIO);
  return stageWidth / 2 + HOVER_SHIFT + (cardW * HOVER_SCALE) / 2 + DESC_GAP;
}

/** DOM에 둘 인덱스: 가운데 ±WINDOW(양 끝 이어짐). 적으면 전부. */
export function visibleIndices(focus: number, n: number): number[] {
  if (n <= WINDOW * 2 + 1) return Array.from({ length: n }, (_, i) => i);
  const out: number[] = [];
  for (let k = -WINDOW; k <= WINDOW; k++) out.push(normalizeIndex(focus + k, n));
  return out.sort((a, b) => a - b);
}

/** 키보드로 닿을 수 있는 카드(가운데 ±2 안)만 tabIndex 0. */
export function cardTabIndex(d: number): 0 | -1 {
  return Math.abs(d) < 2.5 ? 0 : -1;
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000;
}

// SCR-P05 로드맵 우주 배경(FN-P12a): 한 번만 그려 두는 타일 그림(캔버스 → 데이터 주소).
// 먼 별(크기 · 밝기 · 밀도가 제각각, 활동 별보다 늘 작고 흐리게), 은하 띠 성운(흐름 · 짙고 옅은 부분 · 어두운 먼지 줄기), 가까운 별(가끔 은은한 번짐).
// 화면을 움직일 때는 그려 둔 그림의 위치만 옮기므로(시차) 탐색이 버벅이지 않는다. 색은 CSS 토큰에서 읽는다.
import { hash01 } from "@/lib/star-map";
import { withAlpha } from "./galaxy";

type Palette = { ivory: string; lime: string; nebula: string; navy: string; teal: string; sage: string; aurora: string; auroraTeal: string };

export function readPalette(el: Element): Palette {
  const css = getComputedStyle(el);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { ivory: v("--star-ivory"), lime: v("--lime"), nebula: v("--cosmos-nebula"), navy: v("--cosmos-navy"), teal: v("--cosmos-teal"), sage: v("--archive-sage"), aurora: v("--aurora-mint"), auroraTeal: v("--aurora-teal") };
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

/** 타일 안에서 가장자리를 넘는 점은 반대편에도 그려 이음새 없이 반복되게 */
function wrapped(w: number, h: number, x: number, y: number, r: number, draw: (x: number, y: number) => void) {
  draw(x, y);
  if (x < r) draw(x + w, y);
  if (x > w - r) draw(x - w, y);
  if (y < r) draw(x, y + h);
  if (y > h - r) draw(x, y - h);
}

function soft(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** 먼 별 타일(가로 · 세로 반복): 대부분 아주 작고 흐린 점, 드물게 조금 큰 별 */
export function farStars(p: Palette, size = 1024) {
  const [c, ctx] = canvas(size, size);
  for (let i = 0; i < 1100; i++) {
    const x = hash01(`fx${i}`) * size;
    const y = hash01(`fy${i}`) * size;
    const k = hash01(`fk${i}`);
    const r = k < 0.88 ? 0.3 + k * 0.4 : 0.65 + (k - 0.88) * 4; // 활동 별(중심광 5px)보다 늘 작게
    const color = hash01(`fc${i}`) < 0.18 ? p.lime : hash01(`fc${i}`) < 0.3 ? p.sage : p.ivory;
    ctx.globalAlpha = 0.14 + hash01(`fa${i}`) * (k < 0.88 ? 0.36 : 0.5);
    ctx.fillStyle = color;
    wrapped(size, size, x, y, 2, (px, py) => {
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return c.toDataURL("image/png");
}

/** 가까운 별 타일: 수는 적고 조금 더 크고 밝다. 일부만 은은하게 번진다 */
export function nearStars(p: Palette, size = 1400) {
  const [c, ctx] = canvas(size, size);
  for (let i = 0; i < 90; i++) {
    const x = hash01(`nx${i}`) * size;
    const y = hash01(`ny${i}`) * size;
    const k = hash01(`nk${i}`);
    const color = hash01(`nc${i}`) < 0.25 ? p.lime : p.ivory;
    wrapped(size, size, x, y, 12, (px, py) => {
      if (k > 0.75) soft(ctx, px, py, 4 + k * 5, color, 0.12);
      ctx.globalAlpha = 0.28 + k * 0.32;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, 0.6 + k * 0.6, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return c.toDataURL("image/png");
}


/* ── 값 노이즈(fbm): 오로라 장막의 밝기 결 ── */
function noise2(seed: number) {
  const perm = new Uint8Array(512);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(hash01(`n${seed}:${i}`) * (i + 1));
    [base[i], base[j]] = [base[j]!, base[i]!];
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255]!;
  const val = (x: number, y: number) => perm[(perm[x & 255]! + y) & 255]! / 255;
  const fade = (t: number) => t * t * (3 - 2 * t);
  const n = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = fade(x - xi);
    const yf = fade(y - yi);
    const a = val(xi, yi);
    const b = val(xi + 1, yi);
    const c = val(xi, yi + 1);
    const d = val(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  return (x: number, y: number, oct: number) => {
    let sum = 0;
    let amp = 0.5;
    let f = 1;
    for (let o = 0; o < oct; o++) {
      sum += amp * n(x * f, y * f);
      f *= 2.03;
      amp *= 0.5;
    }
    return sum / (1 - Math.pow(0.5, oct));
  };
}
/** 오로라 장막 한 장: 얇고 긴 빛줄기가 접힌 띠(아랫단이 가장 밝고 위로 옅어짐). 가장자리에만 두고 가운데는 비운다.
 *  layer: back = 넓고 옅은 장막 두 겹, front = 가늘고 선명한 결 한 겹. 빛줄기 하나하나가 결이 되도록 1 ~ 2px 선으로 그린다. */
export function auroraTexture(p: Palette, w: number, h: number, layer: "back" | "front", done: (url: string) => void) {
  const [c, ctx] = canvas(w, h);
  const n = noise2(layer === "back" ? 5 : 17);
  const TAU = Math.PI * 2;
  type Curtain = { edge: (t: number) => number; len: number; color: string; glow: string; alpha: number; skew: number; freq: number; seed: number };
  const curtains: Curtain[] =
    layer === "back"
      ? [
          // 위쪽: 화면 위를 가로지르며 접힌 장막
          { edge: (t) => h * (0.27 + 0.07 * Math.sin(t * 1.1 + 0.6) + 0.035 * Math.sin(t * 3.7 + 1.2)), len: h * 0.3, color: p.aurora, glow: p.auroraTeal, alpha: 0.7, skew: 26, freq: 2.6, seed: 1 },
          // 아래쪽: 바닥 가장자리에서 올라오는 낮은 장막
          { edge: (t) => h * (0.98 - 0.05 * Math.sin(t * 1.4 + 2.1) - 0.02 * Math.sin(t * 4.1)), len: h * 0.24, color: p.auroraTeal, glow: p.aurora, alpha: 0.5, skew: -18, freq: 2.1, seed: 2 },
        ]
      : [
          { edge: (t) => h * (0.17 + 0.09 * Math.sin(t * 1.6 + 2.4) + 0.03 * Math.sin(t * 6.3 + 0.4)), len: h * 0.17, color: p.aurora, glow: p.ivory, alpha: 0.8, skew: 34, freq: 4.2, seed: 3 },
          { edge: (t) => h * (0.86 + 0.06 * Math.sin(t * 2.2 + 0.3)), len: h * 0.14, color: p.aurora, glow: p.auroraTeal, alpha: 0.5, skew: -26, freq: 3.4, seed: 4 },
        ];
  ctx.globalCompositeOperation = "lighter";
  const step = layer === "back" ? 1.3 : 1;
  for (const cu of curtains) {
    for (let x = -40; x < w + 40; x += step) {
      const t = (x / w) * TAU;
      // 접힌 주름: 밝기가 띠 모양으로 오르내리고(결), 아주 밝은 줄이 드문드문
      const band = n(x / w * cu.freq * 3 + cu.seed * 7, cu.seed, 3);
      const fold = Math.pow(Math.max(0, Math.sin(t * cu.freq * 2.3 + band * 6 + cu.seed)), 3);
      // 빛줄기 하나하나의 밝기 차이(가는 결): 이웃한 줄끼리도 조금씩 다르게
      const streak = 0.35 + 0.65 * Math.pow(n(x * 0.21 + cu.seed * 13, cu.seed * 5, 2), 1.5);
      const I = Math.pow(Math.max(0, band - 0.24) / 0.76, 1.5) * (0.45 + 0.55 * fold) * streak;
      if (I < 0.02) continue;
      const y0 = cu.edge(t);
      const L = cu.len * (0.55 + 0.6 * n(x / w * 9 + cu.seed, cu.seed * 3, 2));
      const sk = cu.skew * Math.sin(t * 2.2 + cu.seed);
      const g = ctx.createLinearGradient(x, y0, x + sk, y0 - L);
      g.addColorStop(0, withAlpha(cu.glow, Math.min(1, cu.alpha * I * 1.4)));
      g.addColorStop(0.06, withAlpha(cu.color, cu.alpha * I));
      g.addColorStop(0.45, withAlpha(cu.color, cu.alpha * I * 0.38));
      g.addColorStop(1, withAlpha(cu.color, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = step * (0.7 + fold * 0.5);
      ctx.beginPath();
      ctx.moveTo(x, y0 + 2);
      ctx.lineTo(x + sk, y0 - L);
      ctx.stroke();
    }
  }
  window.setTimeout(() => done(c.toDataURL("image/png")), 0);
}

// SCR-P05 로드맵 우주 배경(FN-P12a): 한 번만 그려 두는 타일 그림(캔버스 → 데이터 주소).
// 먼 별(크기 · 밝기 · 밀도가 제각각, 활동 별보다 늘 작고 흐리게), 은하 띠 성운(흐름 · 짙고 옅은 부분 · 어두운 먼지 줄기), 가까운 별(가끔 은은한 번짐).
// 화면을 움직일 때는 그려 둔 그림의 위치만 옮기므로(시차) 탐색이 버벅이지 않는다. 색은 CSS 토큰에서 읽는다.
import { hash01 } from "@/lib/star-map";

type Palette = { ivory: string; lime: string; nebula: string; navy: string; teal: string; sage: string };

export function readPalette(el: Element): Palette {
  const css = getComputedStyle(el);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { ivory: v("--star-ivory"), lime: v("--lime"), nebula: v("--cosmos-nebula"), navy: v("--cosmos-navy"), teal: v("--cosmos-teal"), sage: v("--archive-sage") };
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

/**
 * 은하 띠 성운 타일(가로로만 반복, 세로 가운데가 띠). 띠는 완만하게 물결치고, 곳에 따라 짙고 옅으며,
 * 어두운 먼지 줄기가 띠를 가른다. 띠 안에는 아주 작은 별이 더 촘촘하다.
 */
export function galaxyBand(p: Palette, w = 2400, h = 1000) {
  const [c, ctx] = canvas(w, h);
  const mid = (x: number) => h / 2 + Math.sin((x / w) * Math.PI * 2) * h * 0.06 + Math.sin((x / w) * Math.PI * 6 + 1) * h * 0.025;
  const density = (x: number) => 0.55 + 0.45 * Math.sin((x / w) * Math.PI * 2 + 0.7) ** 2; // 띠를 따라 짙고 옅은 곳
  // 1) 넓고 옅은 바탕빛(남색 · 청록)
  for (let i = 0; i < 70; i++) {
    const x = (i / 70) * w + hash01(`bx${i}`) * 40;
    const y = mid(x) + (hash01(`by${i}`) - 0.5) * h * 0.2;
    wrapped(w, h, x, y, 360, (px, py) => soft(ctx, px, py, 220 + hash01(`br${i}`) * 160, hash01(`bc${i}`) < 0.5 ? p.teal : p.navy, 0.5 * density(x)));
  }
  // 2) 성운 덩어리(초록빛 · 가운데 아이보리 기운)
  for (let i = 0; i < 260; i++) {
    const x = hash01(`nx${i}`, 3) * w;
    const spreadY = (hash01(`ns${i}`, 3) - 0.5) * h * 0.16;
    const y = mid(x) + spreadY;
    const core = Math.abs(spreadY) < h * 0.03;
    const color = core && hash01(`nc${i}`, 3) < 0.35 ? p.ivory : hash01(`nc${i}`, 3) < 0.6 ? p.nebula : p.sage;
    wrapped(w, h, x, y, 160, (px, py) => soft(ctx, px, py, 30 + hash01(`nr${i}`, 3) * 110, color, (core ? 0.07 : 0.045) * density(x)));
  }
  // 3) 어두운 먼지 줄기(지우기)
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 140; i++) {
    const x = hash01(`dx${i}`, 5) * w;
    const y = mid(x) + (hash01(`dy${i}`, 5) - 0.5) * h * 0.07;
    wrapped(w, h, x, y, 80, (px, py) => soft(ctx, px, py, 14 + hash01(`dr${i}`, 5) * 46, "black", 0.22));
  }
  ctx.globalCompositeOperation = "source-over";
  // 4) 띠 안의 촘촘한 작은 별
  for (let i = 0; i < 1400; i++) {
    const x = hash01(`sx${i}`, 9) * w;
    const g = (hash01(`sy${i}`, 9) + hash01(`sz${i}`, 9) + hash01(`sw${i}`, 9)) / 3 - 0.5; // 가운데 몰림
    const y = mid(x) + g * h * 0.32;
    ctx.globalAlpha = (0.12 + hash01(`sa${i}`, 9) * 0.4) * density(x);
    ctx.fillStyle = hash01(`sc${i}`, 9) < 0.2 ? p.lime : p.ivory;
    ctx.beginPath();
    ctx.arc(x, y, 0.3 + hash01(`sr${i}`, 9) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  return c.toDataURL("image/png");
}

/* ── 성운 질감(탐색 깊이에 따라 드러남): 밝고 어두운 결 · 가느다란 먼지층이 있는 우주 구름 ──
   값 노이즈 + 영역 비틀기(domain warp)로 흐르는 결을 만들고, 능선 노이즈로 어두운 먼지 줄기를 판다.
   색은 토큰(남색 · 청록 · 회녹)만, 채도 낮게. 화면을 막지 않도록 몇 줄씩 나눠 그린다(다 그리면 done). */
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
const rgb = (hex: string) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)] : [40, 80, 70];
};
/** 성운 한 장(비동기로 나눠 그림). layer: back = 큰 덩어리 · 넓게, front = 가는 결 · 성기게 */
export function nebulaTexture(p: Palette, w: number, h: number, layer: "back" | "front", done: (url: string) => void) {
  const [c, ctx] = canvas(w, h);
  const img = ctx.createImageData(w, h);
  const fbm = noise2(layer === "back" ? 11 : 23);
  const warp = noise2(layer === "back" ? 31 : 47);
  const [navy, teal, neb, sage, ivory] = [p.navy, p.teal, p.nebula, p.sage, p.ivory].map(rgb) as number[][];
  const scale = layer === "back" ? 3.2 : 5.5;
  let y = 0;
  const rows = 24;
  const step = () => {
    const end = Math.min(h, y + rows);
    for (; y < end; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x / w) * scale;
        const ny = (y / w) * scale;
        // 흐르는 결: 좌표를 노이즈로 비튼 뒤 다시 노이즈
        const wx = warp(nx + 3.1, ny + 1.7, 3);
        const wy = warp(nx - 2.3, ny + 4.9, 3);
        const d = fbm(nx + wx * 1.6, ny + wy * 1.6, 5);
        // 먼지 줄기: 능선(값이 0.5 근처인 가는 띠)을 어둡게
        const ridge = 1 - Math.abs(fbm(nx * 1.7 + wy, ny * 1.7 - wx, 4) * 2 - 1);
        const dust = Math.pow(Math.max(0, ridge - 0.72) / 0.28, 1.6);
        let dens = Math.max(0, (d - (layer === "back" ? 0.42 : 0.5)) / 0.4);
        dens = Math.min(1, dens * dens * (3 - 2 * dens)) * (1 - 0.85 * dust);
        // 색: 어두운 곳은 남색 · 청록, 짙은 곳은 회녹 · 성운색, 가장 짙은 곳에만 아주 옅은 아이보리 기운
        const tone = warp(nx * 0.6 + 7, ny * 0.6, 2);
        const k = (y * w + x) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const lo = navy![ch]! + (teal![ch]! - navy![ch]!) * tone;
          const hi = neb![ch]! + (sage![ch]! - neb![ch]!) * (1 - tone) * 0.5;
          const v = lo + (hi - lo) * dens + (ivory![ch]! - hi) * Math.max(0, dens - 0.85) * 0.5;
          img.data[k + ch] = v;
        }
        img.data[k + 3] = Math.round(255 * Math.min(1, dens * (layer === "back" ? 0.95 : 0.8)));
      }
    }
    if (y < h) {
      window.setTimeout(step, 0);
      return;
    }
    ctx.putImageData(img, 0, 0);
    done(c.toDataURL("image/png"));
  };
  window.setTimeout(step, 0);
}

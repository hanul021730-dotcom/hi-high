// SCR-P05 로드맵 전체 보기(FN-P12a, 2026-11-06 구형 공간): 하나의 큰 둥근 우주 공간을 캔버스 한 장에 그린다.
// - 공간 안에 실제 데이터의 기수마다 한 구역(별무리)을 서로 다른 방향 · 깊이에 둔다. 구의 껍데기 · 격자선은 없고,
//   앞뒤 거리에 따른 크기 · 밝기 차이와 회전할 때의 움직임으로 둥근 공간이 느껴지게 한다(공간 전체에 장식 별을 고르게 흩뿌림).
// - 공간 전체가 하나로 아주 천천히 돈다. 끌면 같은 공간의 각도를 돌려본다(좌우는 한 바퀴 내내, 위아래는 뒤집히지 않게 막음).
// - 기수마다 가장 밝은 대표 별(입구: 고리 + 십자 빛). 올리거나 초점이 가면 회전이 잦아들고 그 기수 별무리가 빛난다.
// - 들어가기: 대표 별이 살짝 휜 길로 가운데에 오며 빛 꼬리 → 빛을 머금음 → 활동 별이 깊이 차이를 두고 첫 활동 월 자리(targets)로 펼쳐짐.
//   나오기: 들어가기 직전 각도 그대로, 짧게 물러나며 공간이 다시 나타나고 들어갔던 대표 별이 잠깐 밝아짐.
// - 별마다 DOM 요소를 두지 않고 미리 그린 빛 그림(sprite)을 찍기만 한다. 가만히 돌 때는 초당 24장(휴대폰 20장).
//   대표 별 버튼 · 기수 이름(늘 정면)은 DOM이고, 그릴 때마다 onFrame으로 자리를 알려 준다. 색은 CSS 토큰(readPalette).
import { hash01, point3d } from "@/lib/star-map";

export type Palette = { ivory: string; lime: string; nebula: string; navy: string; teal: string; sage: string };
export type GalaxyTerm = { term: number; stars: { id: string; tier: 1 | 2 | 3; upcoming: boolean }[] };
/** 대표 별의 화면 자리(front: 1 = 가장 앞, 0 = 가장 뒤) */
export type RepSpot = { x: number; y: number; front: number; scale: number };

type V3 = { x: number; y: number; z: number };
type Pt = V3 & { id: string; tier: number; upcoming: boolean; tw: number; tw2: number; ph: number; len: number; si: number };
type Zone = { term: number; c: V3; pts: Pt[]; lines: [number, number][]; boost: number; flash: number };
type Phase =
  | { kind: "enter"; i: number; t0: number; from: { x: number; y: number }; targets: Map<string, { x: number; y: number }>; done: () => void; hold?: () => void; trail: { x: number; y: number; t: number }[]; fired: boolean; held: boolean }
  | { kind: "exit"; i: number; t0: number };

const SPIN = 0.04; // 라디안/초: 약 2분 40초에 한 바퀴
const BASE_PITCH = 0.2; // 살짝 내려다보는 각도
const MAX_PITCH = 0.55; // 위아래로 돌려볼 수 있는 범위(뒤집히지 않게)
const FOCAL = 2.4; // 원근(구 반지름의 배수): 앞 · 뒤 크기 차이로 둥근 공간이 느껴지게
const ENTER = { fly: 480, hold: 220, open: 700 }; // 합 1.4초
const EXIT_MS = 560;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function sprite(size: number, paint: (ctx: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d")!, size);
  return c;
}
/** 토큰 색(#rrggbb)에 투명도를 더한 rgba(캔버스는 color-mix를 모르는 브라우저가 있어 직접 계산) */
export function withAlpha(color: string, alpha: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color.trim());
  if (!m) return alpha >= 0.5 ? color : "transparent";
  return `rgba(${parseInt(m[1]!, 16)}, ${parseInt(m[2]!, 16)}, ${parseInt(m[3]!, 16)}, ${alpha})`;
}
function rays(ctx: CanvasRenderingContext2D, s: number, color: string, diagonal: boolean) {
  const ray = (len: number, width: number, alpha: number) => {
    const g = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
    g.addColorStop(0, withAlpha(color, 0));
    g.addColorStop(0.3, withAlpha(color, 0.55 * alpha));
    g.addColorStop(0.5, withAlpha(color, alpha));
    g.addColorStop(0.7, withAlpha(color, 0.55 * alpha));
    g.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.lineTo(0, -width / 2);
    ctx.lineTo(len / 2, 0);
    ctx.lineTo(0, width / 2);
    ctx.closePath();
    ctx.fill();
  };
  ctx.translate(s / 2, s / 2);
  for (const r of [0, Math.PI / 2]) {
    ctx.save();
    ctx.rotate(r);
    ray(s, 2.6, 1);
    ctx.restore();
  }
  if (diagonal)
    for (const r of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save();
      ctx.rotate(r);
      ray(s * 0.42, 1.8, 0.4);
      ctx.restore();
    }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
function radial(ctx: CanvasRenderingContext2D, s: number, stops: [number, string, number][]) {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [at, color, alpha] of stops) g.addColorStop(at, withAlpha(color, alpha));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
}

export class Galaxy {
  private ctx: CanvasRenderingContext2D;
  private zones: Zone[];
  private decor: (V3 & { a: number; s: number })[];
  private w = 1;
  private h = 1;
  private cx = 0;
  private cy = 0;
  private R = 200;
  private dpr = 1;
  private yaw = 0;
  private pitch = 0;
  private spin = 1;
  private hover: number | null = null;
  private focus: number | null = null;
  private frame = 0;
  private last = 0;
  private lastDraw = 0;
  private lastDrag = 0;
  private idleMs = 1000 / 24;
  private phase: Phase | null = null;
  private running = false;
  private sprites: Record<"halo" | "halo1" | "core" | "core1" | "spike" | "spike8" | "rep" | "glow" | "nebula", HTMLCanvasElement>;
  /** 그릴 때마다 대표 별 자리를 알려 준다(DOM 버튼 · 기수 이름 자리) */
  onFrame: ((reps: RepSpot[]) => void) | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private nebulaCanvas: HTMLCanvasElement,
    private p: Palette,
    terms: GalaxyTerm[],
    private reduced: boolean,
    mobile: boolean,
  ) {
    this.ctx = canvas.getContext("2d")!;
    const n = terms.length;
    this.zones = terms.map((t, i) => {
      // 기수 구역 가운데: 구 안쪽(반지름 0.56)의 서로 다른 방향 · 높이(황금각으로 고르게 나눔, 위아래는 너무 치우치지 않게)
      const y = n === 1 ? 0 : (1 - (2 * (i + 0.5)) / n) * 0.45;
      const ring = Math.sqrt(1 - y * y);
      const a = i * 2.39996 + 0.6;
      const c = { x: Math.cos(a) * ring * 0.52, y: y * 0.52, z: Math.sin(a) * ring * 0.52 };
      const spread = 0.42; // 구역 크기(구 반지름의 배수): 별이 공간 안에 여유 있게 퍼지게
      const tilt = hash01(`z${t.term}`, 3) * Math.PI;
      const pts = t.stars.map((s) => {
        const q = point3d(s.id);
        // 구역마다 다른 방향으로 기울인 납작한 별무리
        const x = q.x * Math.cos(tilt) - q.z * Math.sin(tilt);
        const z = q.x * Math.sin(tilt) + q.z * Math.cos(tilt);
        return { x: c.x + x * spread, y: c.y + q.y * spread, z: c.z + z * spread, id: s.id, tier: s.tier, upcoming: s.upcoming, tw: 5 + hash01(s.id, 5) * 6, tw2: 3.4 + hash01(s.id, 7) * 4, ph: hash01(s.id, 6) * Math.PI * 2, len: 0.78 + hash01(s.id, 8) * 0.5, si: 0.6 + hash01(s.id, 9) * 0.4 };
      });
      // 연결선: 가까운 별끼리 일부만(id로 정해져 늘 같음)
      const lines: [number, number][] = [];
      pts.forEach((p1, a1) => {
        let best = -1;
        let bd = Infinity;
        pts.forEach((p2, b1) => {
          if (a1 === b1) return;
          const d = Math.hypot(p1.x - p2.x, p1.y - p2.y, p1.z - p2.z);
          if (d < bd) {
            bd = d;
            best = b1;
          }
        });
        if (best >= 0 && bd < 0.24 && hash01(p1.id + pts[best]!.id, 3) > 0.55 && !lines.some(([x2, y2]) => (x2 === best && y2 === a1) || (x2 === a1 && y2 === best))) lines.push([a1, best]);
      });
      return { term: t.term, c, pts, lines, boost: 0, flash: 0 };
    });
    // 공간을 채우는 장식 별: 구 안에 고르게(가운데에 몰리지 않게 부피 기준). 휴대폰은 수를 줄인다
    const count = mobile ? 180 : 420;
    this.decor = Array.from({ length: count }, (_, k) => {
      const u = hash01(`d${k}`, 1) * 2 - 1;
      const phi = hash01(`d${k}`, 2) * Math.PI * 2;
      const r = Math.cbrt(0.08 + 0.92 * hash01(`d${k}`, 3));
      const ring = Math.sqrt(1 - u * u);
      return { x: r * ring * Math.cos(phi), y: r * u, z: r * ring * Math.sin(phi), a: 0.35 + hash01(`d${k}`, 4) * 0.55, s: 1 + hash01(`d${k}`, 5) * 1.6 };
    });
    // 처음엔 가장 최근 기수가 앞쪽에 오도록
    if (this.zones.length) this.yaw = this.facing(this.zones[this.zones.length - 1]!.c);
    if (reduced) this.spin = 0;
    const { ivory, lime, nebula, teal, navy } = p;
    this.sprites = {
      // 천체사진 같은 별빛: 가운데에서 빠르게 옅어지는 광채(큰 원에 흐림을 씌운 모양이 아니게)
      halo: sprite(64, (c, s) => radial(c, s, [[0, ivory, 0.7], [0.07, ivory, 0.22], [0.18, lime, 0.08], [0.32, nebula, 0.03], [0.5, nebula, 0], [1, nebula, 0]])),
      halo1: sprite(128, (c, s) => radial(c, s, [[0, ivory, 0.8], [0.06, ivory, 0.3], [0.16, lime, 0.12], [0.3, lime, 0.05], [0.5, nebula, 0], [1, nebula, 0]])),
      core: sprite(24, (c, s) => radial(c, s, [[0, ivory, 1], [0.35, ivory, 1], [0.55, ivory, 0.35], [1, ivory, 0]])),
      // 가늘고 끝이 뾰족한 십자 빛줄기(마름모 단면), 주요 활동은 짧고 흐린 대각 빛줄기 더
      spike: sprite(128, (c, s) => rays(c, s, ivory, false)),
      spike8: sprite(128, (c, s) => rays(c, s, ivory, true)),
      // 주요 활동: 중심이 또렷하게 큰 별(번짐만 키우지 않음)
      core1: sprite(40, (c, s) => radial(c, s, [[0, ivory, 1], [0.34, ivory, 1], [0.48, ivory, 0.55], [0.7, lime, 0.15], [1, lime, 0]])),
      rep: sprite(192, (c, s) => {
        radial(c, s, [[0, ivory, 1], [0.07, ivory, 0.95], [0.16, lime, 0.45], [0.4, lime, 0.12], [1, lime, 0]]);
        // 대표 별 표시: 가는 고리 + 십자 빛(활동 별과 구분)
        c.globalAlpha = 0.6;
        c.strokeStyle = ivory;
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(s / 2, s / 2, s * 0.14, 0, Math.PI * 2);
        c.stroke();
        for (const horizontal of [true, false]) {
          const g = horizontal ? c.createLinearGradient(0, 0, s, 0) : c.createLinearGradient(0, 0, 0, s);
          g.addColorStop(0, withAlpha(ivory, 0));
          g.addColorStop(0.5, ivory);
          g.addColorStop(1, withAlpha(ivory, 0));
          c.fillStyle = g;
          c.globalAlpha = horizontal ? 0.65 : 0.45;
          if (horizontal) c.fillRect(0, s / 2 - 0.7, s, 1.4);
          else c.fillRect(s / 2 - 0.7, s * 0.12, 1.4, s * 0.76);
        }
      }),
      glow: sprite(256, (c, s) => radial(c, s, [[0, lime, 0.28], [0.35, nebula, 0.16], [1, teal, 0]])),
      nebula: sprite(256, (c, s) => radial(c, s, [[0, teal, 0.5], [0.45, nebula, 0.2], [1, navy, 0]])),
    };
  }

  /** 기수 구역 가운데 c가 정면(앞쪽 가운데)에 오는 좌우 각도 */
  private facing(c: V3) {
    const a0 = Math.atan2(-c.x, c.z);
    for (const a of [a0, a0 + Math.PI]) if (-c.x * Math.sin(a) + c.z * Math.cos(a) < 0) return a;
    return a0;
  }

  /** 화면에 공간 자리 잡기: 가운데를 충분히 채우는 큰 구. 휴대폰은 화면보다 조금 커서 앞쪽 기수가 중심, 나머지는 주변 · 뒤쪽에 */
  layout(w: number, h: number, top: number, bottom: number, dpr: number, idleFps = 24) {
    this.idleMs = 1000 / idleFps;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const availH = h - top - bottom;
    const narrow = w < 760;
    this.R = narrow ? Math.min(availH * 0.44, w * 0.92) : Math.min(availH * 0.5, w * 0.4);
    this.cx = w / 2;
    this.cy = top + availH / 2;
    this.drawNebula();
    this.draw(performance.now(), true);
  }
  /** 공간 뒤의 성운: 돌지 않으므로 한 번만 그린다 */
  private drawNebula() {
    const c = this.nebulaCanvas;
    const k = Math.min(this.dpr, 1);
    c.width = Math.round(this.w * k);
    c.height = Math.round(this.h * k);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    const R = this.R;
    ctx.globalAlpha = 0.55;
    ctx.drawImage(this.sprites.nebula, this.cx - R * 1.6, this.cy - R * 1.3, R * 3.2, R * 2.6);
    ctx.globalAlpha = 0.3;
    ctx.drawImage(this.sprites.nebula, this.cx - R * 0.4, this.cy - R * 1.1, R * 1.9, R * 1.5);
    ctx.globalAlpha = 1;
  }

  hitTest(x: number, y: number): number | null {
    let best: number | null = null;
    let bz = Infinity;
    this.zones.forEach((z, i) => {
      const q = this.project(z.c);
      if (Math.hypot(x - q.sx, y - q.sy) < 40 && q.z < bz) {
        bz = q.z;
        best = i;
      }
    });
    return best;
  }
  setHover(i: number | null) {
    this.hover = i;
  }
  setFocus(i: number | null) {
    this.focus = i;
  }
  /** 끌어서 같은 공간을 돌려보기: 좌우는 자유롭게, 위아래는 뒤집히지 않게 */
  drag(dx: number, dy: number) {
    this.lastDrag = performance.now();
    this.yaw += dx * 0.006;
    this.pitch = clamp(this.pitch + dy * 0.004, -MAX_PITCH, MAX_PITCH);
  }
  /** 그 기수를 앞쪽으로 천천히 돌려 오기(목록 · 키보드) */
  bringToFront(i: number) {
    const z = this.zones[i];
    if (!z) return;
    const target = this.facing(z.c);
    let d = target - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.turn = { from: this.yaw, to: this.yaw + d, t0: performance.now() };
    this.start();
  }
  private turn: { from: number; to: number; t0: number } | null = null;

  start() {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.lastDraw = 0;
    const loop = (now: number) => {
      if (!this.running) return;
      this.draw(now);
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }
  /** 대표 별의 지금 화면 자리 */
  repAt(i: number) {
    const z = this.zones[i];
    if (!z) return null;
    const q = this.project(z.c);
    return { x: q.sx, y: q.sy };
  }

  enter(i: number, targets: Map<string, { x: number; y: number }>, done: () => void, hold?: () => void) {
    const from = this.repAt(i);
    if (!from) return;
    this.turn = null;
    this.phase = { kind: "enter", i, t0: performance.now(), from, targets, done, hold, trail: [], fired: false, held: false };
    this.start();
  }
  exit(i: number) {
    const z = this.zones[i];
    if (z) z.flash = 1;
    this.phase = { kind: "exit", i, t0: performance.now() };
    this.start();
  }

  private project(v: V3) {
    const cyw = Math.cos(this.yaw);
    const syw = Math.sin(this.yaw);
    const x1 = v.x * cyw + v.z * syw;
    const z1 = -v.x * syw + v.z * cyw;
    const pitch = BASE_PITCH + this.pitch;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y2 = v.y * cp - z1 * sp;
    const z2 = v.y * sp + z1 * cp;
    const k = FOCAL / (FOCAL + z2);
    return { sx: this.cx + x1 * k * this.R, sy: this.cy + y2 * k * this.R, z: z2, k };
  }
  /** 가만히 돌 때는 초당 24장만(회전 · 반짝임이 느려서 눈으로는 같고 일은 절반 이하) */
  private settled() {
    if (this.phase || this.turn || performance.now() - this.lastDrag < 400) return false;
    const still = this.reduced || this.hover !== null || this.focus !== null;
    if (Math.abs((still ? 0 : 1) - this.spin) > 0.01) return false;
    return this.zones.every((z, i) => Math.abs((this.hover === i || this.focus === i ? 1 : 0) - z.boost) < 0.01 && z.flash === 0);
  }

  private draw(now: number, force = false) {
    if (!force && this.settled() && now - this.lastDraw < this.idleMs) return;
    if (!force && this.reduced && this.settled() && this.lastDraw) return; // 모션 줄이기: 가만히 있으면 다시 그리지 않음
    this.lastDraw = now;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    const t = now / 1000;
    const { ctx, sprites: S } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    const ph = this.phase;
    const e = ph ? now - ph.t0 : 0;

    // 회전: 공간 전체가 하나로. 대표 별에 올리거나 초점이 가면 잦아든다
    const still = this.reduced || this.hover !== null || this.focus !== null || ph?.kind === "enter";
    this.spin += ((still ? 0 : 1) - this.spin) * Math.min(1, dt * 3);
    if (this.turn) {
      const k = ease(clamp((now - this.turn.t0) / 700, 0, 1));
      this.yaw = this.turn.from + (this.turn.to - this.turn.from) * k;
      if (k >= 1) this.turn = null;
    } else this.yaw += SPIN * this.spin * dt;
    for (const [i, z] of this.zones.entries()) {
      z.boost += ((this.hover === i || this.focus === i ? 1 : 0) - z.boost) * Math.min(1, dt * 6);
      z.flash = Math.max(0, z.flash - dt / 1.4);
    }

    // 연출: 들어가는 기수 · 나머지 공간
    const enter = ph?.kind === "enter" ? ph : null;
    const fly = enter ? clamp(e / ENTER.fly, 0, 1) : 0;
    const open = enter ? clamp((e - ENTER.fly - ENTER.hold) / ENTER.open, 0, 1) : 0;
    let spaceAlpha = 1;
    let spaceScale = 1;
    if (enter) {
      spaceAlpha = 1 - 0.85 * ease(fly) - 0.15 * open;
      spaceScale = 1 - 0.1 * ease(fly);
    } else if (ph?.kind === "exit") {
      const k = easeOut(clamp(e / EXIT_MS, 0, 1));
      spaceAlpha = k;
      spaceScale = 1.15 - 0.15 * k;
    }
    const R = this.R;
    const place = (q: { sx: number; sy: number }) => ({ x: this.cx + (q.sx - this.cx) * spaceScale, y: this.cy + (q.sy - this.cy) * spaceScale });
    const depth = (z: number) => clamp((z + 1) / 2, 0, 1); // 0 = 앞, 1 = 뒤
    let repAt: { x: number; y: number } | null = null;
    if (enter) {
      const k = ease(fly);
      const to = { x: this.w / 2, y: this.h / 2 };
      const mx = (enter.from.x + to.x) / 2;
      const my = (enter.from.y + to.y) / 2 - Math.hypot(to.x - enter.from.x, to.y - enter.from.y) * 0.22;
      repAt = { x: (1 - k) * (1 - k) * enter.from.x + 2 * (1 - k) * k * mx + k * k * to.x, y: (1 - k) * (1 - k) * enter.from.y + 2 * (1 - k) * k * my + k * k * to.y };
      if (fly < 1) enter.trail.push({ x: repAt.x, y: repAt.y, t: now });
    }
    const collapse = enter ? ease(clamp(e / (ENTER.fly * 0.8), 0, 1)) : 0;

    // 그릴 것 모으기(뒤 → 앞 순으로 찍는다)
    type Item = { z: number; draw: () => void };
    const items: Item[] = [];
    if (spaceAlpha > 0.01) {
      // 장식 별: 밝기 단계(4)별로 모아 한 번에 칠한다(별마다 그림을 찍지 않아 가볍다). 앞쪽은 크고 밝게, 뒤쪽은 작고 흐리게
      const buckets: number[][] = [[], [], [], []];
      for (const d of this.decor) {
        const q = this.project(d);
        const a = d.a * (1 - 0.7 * depth(q.z));
        const pos = place(q);
        const size = d.s * q.k * q.k * 1.1;
        buckets[Math.min(3, Math.floor(a * 4.4))]!.push(pos.x - size / 2, pos.y - size / 2, size);
      }
      ctx.fillStyle = this.p.ivory;
      buckets.forEach((list, b) => {
        if (!list.length) return;
        ctx.globalAlpha = ((b + 0.6) / 4.4) * spaceAlpha;
        ctx.beginPath();
        for (let k = 0; k < list.length; k += 3) {
          const r = list[k + 2]! / 2;
          ctx.moveTo(list[k]! + r * 2, list[k + 1]! + r);
          ctx.arc(list[k]! + r, list[k + 1]! + r, r, 0, Math.PI * 2);
        }
        ctx.fill();
      });
    }
    const reps: RepSpot[] = [];
    this.zones.forEach((zone, i) => {
      const own = enter?.i === i;
      const alpha = own ? 1 : spaceAlpha;
      const cq = this.project(zone.c);
      const front = 1 - depth(cq.z);
      reps.push({ ...place(cq), front, scale: cq.k * spaceScale });
      if (alpha <= 0.01) return;
      const lift = zone.boost; // 대표 별에 올리면 그 기수 별무리가 빛남
      // 대표 별에 올리면 그 기수 근처가 은은하게 빛난다(올렸을 때만 그려 평소엔 가볍게)
      if (lift > 0.02) {
        const g = place(cq);
        const gr = R * 0.7 * cq.k * spaceScale;
        items.push({
          z: cq.z + 0.5,
          draw: () => {
            ctx.globalAlpha = 0.6 * lift * (0.45 + 0.55 * front) * alpha;
            ctx.drawImage(S.glow, g.x - gr, g.y - gr, gr * 2, gr * 2);
          },
        });
      }
      // 연결선
      if (!own || open === 0) {
        const pts = zone.pts.map((p) => place(this.project(p)));
        items.push({
          z: cq.z + 0.3,
          draw: () => {
            ctx.globalAlpha = (0.1 + 0.12 * lift) * (0.4 + 0.6 * front) * alpha * (own ? 1 - collapse : 1);
            ctx.strokeStyle = this.p.ivory;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            for (const [a, b] of zone.lines) {
              ctx.moveTo(pts[a]!.x, pts[a]!.y);
              ctx.lineTo(pts[b]!.x, pts[b]!.y);
            }
            ctx.stroke();
          },
        });
      }
      for (const p of zone.pts) {
        const q = this.project(p);
        const dz = depth(q.z);
        let pos = place(q);
        let a = alpha * (1 - 0.62 * dz) * (1 + 0.35 * lift);
        let size = q.k * (1 + 0.25 * lift);
        if (own && repAt) {
          if (open === 0) {
            pos = { x: pos.x + (repAt.x - pos.x) * collapse, y: pos.y + (repAt.y - pos.y) * collapse };
            a *= 1 - collapse;
          } else {
            // 깊이 차이를 두고 펼쳐져 월별 자리로
            const target = enter!.targets.get(p.id);
            const delay = dz * 0.35;
            const u = easeOut(clamp((open - delay) / 0.65, 0, 1));
            pos = { x: repAt.x + ((target?.x ?? repAt.x) - repAt.x) * u, y: repAt.y + ((target?.y ?? repAt.y) - repAt.y) * u };
            a = u;
            size = 0.6 + 0.6 * u;
          }
        }
        if (a <= 0.01) continue;
        // 반짝임: 중심은 늘 켜 두고, 광채와 빛줄기가 서로 다른 주기로 은은하게 변한다
        const glowK = this.reduced ? 0.85 : 0.6 + 0.4 * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / p.tw + p.ph));
        const rayK = this.reduced ? 0.85 : 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / p.tw2 + p.ph * 1.3));
        items.push({
          z: own && open > 0 ? -10 : q.z,
          draw: () => {
            // 주요 활동은 중심이 조금 더 크고 밝으며 빛줄기 · 광채가 넓게. 일반 활동도 작은 별빛
            const hs = (p.tier === 1 ? 64 : p.tier === 2 ? 26 : 20) * size * (0.9 + 0.15 * glowK);
            ctx.globalAlpha = Math.min(1, a * glowK);
            ctx.drawImage(p.tier === 1 ? S.halo1 : S.halo, pos.x - hs / 2, pos.y - hs / 2, hs, hs);
            const sl = (p.tier === 1 ? 70 : p.tier === 2 ? 22 : 17) * p.len * size * (0.9 + 0.12 * rayK);
            ctx.globalAlpha = Math.min(1, a * p.si * rayK);
            ctx.drawImage(p.tier === 1 ? S.spike8 : S.spike, pos.x - sl / 2, pos.y - sl / 2, sl, sl);
            const d = (p.tier === 1 ? 6.5 : p.tier === 2 ? 4 : 3.4) * size;
            if (p.upcoming) {
              ctx.globalAlpha = Math.min(1, a * 0.9);
              ctx.strokeStyle = this.p.ivory;
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(pos.x, pos.y, 3.6 * size, 0, Math.PI * 2);
              ctx.stroke();
            } else {
              ctx.globalAlpha = Math.min(1, a);
              ctx.drawImage(S.core, pos.x - d, pos.y - d, d * 2, d * 2);
            }
          },
        });
      }
      // 대표 별(입구): 가장 밝게, 올리거나 나올 때 더 밝게
      const rp = repAt && own ? repAt : place(cq);
      const hold = enter && own ? clamp((e - ENTER.fly) / ENTER.hold, 0, 1) : 0;
      const repSize = Math.min(150, R * 0.32) * (own ? cq.k : cq.k * spaceScale) * (1 + 0.15 * lift + 0.3 * zone.flash + 0.35 * Math.sin((Math.PI * hold) / 2) + 0.6 * open);
      const repAlpha = (own ? 1 - easeOut(open) : alpha * (0.5 + 0.5 * front)) * (this.reduced ? 0.95 : 0.88 + 0.12 * Math.sin(t * 1.3 + i));
      items.push({
        z: own ? -20 : cq.z - 0.05,
        draw: () => {
          ctx.globalAlpha = Math.min(1, repAlpha * (1 + 0.3 * lift + 0.5 * zone.flash));
          ctx.drawImage(S.rep, rp.x - repSize / 2, rp.y - repSize / 2, repSize, repSize);
        },
      });
    });
    items.sort((a, b) => b.z - a.z);
    for (const it of items) it.draw();

    if (enter) {
      // 빛 꼬리: 지나간 자리부터 사라짐
      enter.trail = enter.trail.filter((q) => now - q.t < 280);
      ctx.strokeStyle = this.p.ivory;
      ctx.lineCap = "round";
      for (let k = 1; k < enter.trail.length; k++) {
        const a = enter.trail[k - 1]!;
        const b = enter.trail[k]!;
        const life = 1 - (now - b.t) / 280;
        ctx.globalAlpha = 0.55 * life;
        ctx.lineWidth = 0.6 + 2.6 * life;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      if (e >= ENTER.fly && !enter.held) {
        enter.held = true;
        enter.hold?.();
      }
      if (e >= ENTER.fly + ENTER.hold + ENTER.open && !enter.fired) {
        enter.fired = true;
        this.phase = null;
        this.stop();
        enter.done();
      }
    } else if (ph?.kind === "exit" && e > EXIT_MS) {
      this.phase = null;
    }
    ctx.globalAlpha = 1;
    this.onFrame?.(reps);
  }
}

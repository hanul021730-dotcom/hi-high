// SCR-P05 로드맵 전체 보기(FN-P12a): 기수별 입체 별무리를 캔버스 한 장에 그린다.
// - 별무리마다 제자리에서 아주 천천히 회전(자기 축). 화면 전체가 돌거나 별무리가 떠다니지 않는다.
// - 끌기로 각도를 바꿀 수 있지만 범위가 막혀 있어 뒤집히지 않는다. 올리거나 초점이 가면 그 별무리 회전이 부드럽게 멈추고 대표 별이 밝아진다.
// - 대표 별(별무리 가운데 = 회전 중심)은 개별 활동과 다른 모양: 크고 따뜻한 광채 + 고리.
// - 성운은 돌지 않으므로 따로 한 장에 한 번만 그리고, 가만히 돌 때는 초당 24장만 그린다.
// - 들어가기: 대표 별이 살짝 휜 길로 가운데에 오며 빛 꼬리 → 빛을 머금음 → 광채가 화면 밖으로 넓어지며 활동 별이 깊이 차이를 두고 펼쳐져
//   첫 활동 월 자리(targets)에 정렬. 나오기: 짧게 뒤로 물러나며 원래 구도, 들어갔던 대표 별이 잠깐 밝아짐.
// 별마다 DOM 요소를 두지 않고 미리 그린 빛 그림(sprite)을 찍기만 해서 매 프레임 스타일 계산이 없다. 색은 CSS 토큰(readPalette).
import { hash01, point3d } from "@/lib/star-map";

export type Palette = { ivory: string; lime: string; nebula: string; navy: string; teal: string; sage: string };
export type GalaxyTerm = { term: number; stars: { id: string; tier: 1 | 2 | 3; upcoming: boolean }[] };
export type ClusterSpot = { term: number; cx: number; cy: number; r: number };

type Pt = { id: string; x: number; y: number; z: number; tier: number; upcoming: boolean; tw: number; tw2: number; ph: number };
type Cluster = {
  term: number;
  pts: Pt[];
  lines: [number, number][];
  roll: number;
  angle: number;
  spin: number; // 1 = 돌고, 0 = 멈춤(올림 · 초점)
  boost: number; // 대표 별 밝기 더하기(0 ~ 1)
  flash: number; // 나올 때 잠깐 밝아짐(1 → 0)
  cx: number;
  cy: number;
  r: number;
};
type Phase =
  | { kind: "enter"; i: number; t0: number; from: { x: number; y: number }; targets: Map<string, { x: number; y: number }>; done: () => void; hold?: () => void; trail: { x: number; y: number; t: number }[]; fired: boolean; held: boolean }
  | { kind: "exit"; i: number; t0: number };

const SPIN = 0.035; // 라디안/초: 약 3분에 한 바퀴("아까보다 각도가 조금 달라졌네")
const BASE_PITCH = 0.42; // 비스듬히 내려다보는 각도
const MAX_YAW = 0.8;
const MAX_PITCH = 0.3;
const FOCAL = 3.2;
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
function radial(ctx: CanvasRenderingContext2D, s: number, stops: [number, string, number][]) {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [at, color, alpha] of stops) g.addColorStop(at, withAlpha(color, alpha));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
}

export class Galaxy {
  private ctx: CanvasRenderingContext2D;
  private clusters: Cluster[];
  private w = 1;
  private h = 1;
  private dpr = 1;
  private yaw = 0;
  private pitch = 0;
  private hover: number | null = null;
  private focus: number | null = null;
  private frame = 0;
  private last = 0;
  private phase: Phase | null = null;
  private running = false;
  private lastDraw = 0;
  private lastDrag = 0;
  private idleMs = 1000 / 24;
  private sprites: { halo: HTMLCanvasElement; halo1: HTMLCanvasElement; core: HTMLCanvasElement; rep: HTMLCanvasElement; nebula: HTMLCanvasElement; nebula2: HTMLCanvasElement };

  constructor(
    private canvas: HTMLCanvasElement,
    private nebulaCanvas: HTMLCanvasElement,
    private p: Palette,
    terms: GalaxyTerm[],
    private reduced: boolean,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.clusters = terms.map((t) => {
      const pts = t.stars.map((s) => ({ ...point3d(s.id), id: s.id, tier: s.tier, upcoming: s.upcoming, tw: 5 + hash01(s.id, 5) * 6, tw2: 3.4 + hash01(s.id, 7) * 4, ph: hash01(s.id, 6) * Math.PI * 2 }));
      // 연결선: 가까운 별끼리 일부만(id로 정해져 늘 같음)
      const lines: [number, number][] = [];
      pts.forEach((a, i) => {
        let best = -1;
        let bd = Infinity;
        pts.forEach((b, j) => {
          if (i === j) return;
          const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
          if (d < bd) {
            bd = d;
            best = j;
          }
        });
        if (best >= 0 && bd < 0.62 && hash01(a.id + pts[best]!.id, 3) > 0.55 && !lines.some(([x, y]) => (x === best && y === i) || (x === i && y === best))) lines.push([i, best]);
      });
      return { term: t.term, pts, lines, roll: (hash01(`t${t.term}`, 4) - 0.5) * 0.6, angle: hash01(`t${t.term}`, 5) * Math.PI * 2, spin: reduced ? 0 : 1, boost: 0, flash: 0, cx: 0, cy: 0, r: 100 };
    });
    const { ivory, lime, nebula, teal, navy } = p;
    this.sprites = {
      halo: sprite(64, (c, s) => radial(c, s, [[0, ivory, 0.5], [0.26, lime, 0.16], [0.5, nebula, 0.06], [1, nebula, 0]])),
      halo1: sprite(96, (c, s) => radial(c, s, [[0, ivory, 0.62], [0.22, lime, 0.24], [0.45, lime, 0.08], [1, lime, 0]])),
      core: sprite(24, (c, s) => radial(c, s, [[0, ivory, 1], [0.22, ivory, 1], [0.42, ivory, 0.45], [1, ivory, 0]])),
      rep: sprite(192, (c, s) => {
        radial(c, s, [[0, ivory, 1], [0.06, ivory, 0.95], [0.16, lime, 0.42], [0.4, lime, 0.12], [1, lime, 0]]);
        // 대표 별 표시: 가는 고리 + 십자 빛(개별 활동 별과 구분)
        c.globalAlpha = 0.55;
        c.strokeStyle = ivory;
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(s / 2, s / 2, s * 0.13, 0, Math.PI * 2);
        c.stroke();
        for (const horizontal of [true, false]) {
          const g = horizontal ? c.createLinearGradient(0, 0, s, 0) : c.createLinearGradient(0, 0, 0, s);
          g.addColorStop(0, withAlpha(ivory, 0));
          g.addColorStop(0.5, ivory);
          g.addColorStop(1, withAlpha(ivory, 0));
          c.fillStyle = g;
          c.globalAlpha = horizontal ? 0.6 : 0.4;
          if (horizontal) c.fillRect(0, s / 2 - 0.6, s, 1.2);
          else c.fillRect(s / 2 - 0.6, s * 0.15, 1.2, s * 0.7);
        }
      }),
      nebula: sprite(256, (c, s) => radial(c, s, [[0, teal, 0.55], [0.45, nebula, 0.22], [1, navy, 0]])),
      nebula2: sprite(256, (c, s) => radial(c, s, [[0, nebula, 0.4], [0.5, teal, 0.12], [1, teal, 0]])),
    };
  }

  /** 화면에 별무리 자리 잡기(기수 수 · 화면 비율에 맞춰 가장 크게, 사이에 여백 충분히) */
  layout(w: number, h: number, top: number, bottom: number, dpr: number, idleFps = 24): ClusterSpot[] {
    this.idleMs = 1000 / idleFps;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const n = this.clusters.length;
    const availW = w - 48;
    const availH = h - top - bottom;
    let best = { cols: 1, r: 0 };
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const r = Math.min(availW / cols, availH / rows) * 0.37;
      if (r > best.r) best = { cols, r };
    }
    const rows = Math.ceil(n / best.cols);
    const cw = availW / best.cols;
    const ch = availH / rows;
    this.clusters.forEach((c, i) => {
      const col = i % best.cols;
      const row = Math.floor(i / best.cols);
      const inRow = Math.min(best.cols, n - row * best.cols);
      const offset = (best.cols - inRow) * cw * 0.5; // 마지막 줄이 덜 차면 가운데로
      c.r = Math.min(best.r, 300);
      c.cx = 24 + offset + col * cw + cw / 2;
      // 한 줄이면 살짝 엇갈려 비스듬한 흐름
      c.cy = top + row * ch + ch / 2 + (rows === 1 && n > 1 ? (i % 2 ? 1 : -1) * ch * 0.06 : 0);
    });
    this.drawNebulae();
    this.draw(performance.now(), true);
    return this.spots();
  }
  /** 성운은 돌지 않으므로 따로 한 번만 그린다(매 프레임 큰 그림을 다시 칠하지 않게) */
  private drawNebulae() {
    const c = this.nebulaCanvas;
    c.width = Math.round(this.w * Math.min(this.dpr, 1));
    c.height = Math.round(this.h * Math.min(this.dpr, 1));
    const ctx = c.getContext("2d")!;
    const k = Math.min(this.dpr, 1);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    for (const cl of this.clusters) {
      const R = cl.r;
      ctx.globalAlpha = 0.5;
      ctx.drawImage(this.sprites.nebula, cl.cx - R * 1.7, cl.cy - R * 1.25, R * 3.4, R * 2.5);
      ctx.globalAlpha = 0.35;
      const ox = (hash01(`n${cl.term}`, 1) - 0.5) * R;
      ctx.drawImage(this.sprites.nebula2, cl.cx + ox - R * 0.9, cl.cy - R * 0.8, R * 1.8, R * 1.6);
    }
    ctx.globalAlpha = 1;
  }
  spots(): ClusterSpot[] {
    return this.clusters.map((c) => ({ term: c.term, cx: c.cx, cy: c.cy, r: c.r }));
  }
  hitTest(x: number, y: number): number | null {
    let best: number | null = null;
    let bd = Infinity;
    this.clusters.forEach((c, i) => {
      const d = Math.hypot(x - c.cx, y - c.cy);
      if (d < c.r * 1.1 && d < bd) {
        bd = d;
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
  /** 끌어서 각도 바꾸기(범위 안에서만) */
  drag(dx: number, dy: number) {
    this.lastDrag = performance.now();
    this.yaw = clamp(this.yaw + dx * 0.006, -MAX_YAW, MAX_YAW);
    this.pitch = clamp(this.pitch + dy * 0.004, -MAX_PITCH, MAX_PITCH);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    const loop = (now: number) => {
      if (!this.running) return;
      this.draw(now);
      this.frame = requestAnimationFrame(loop);
    };
    this.lastDraw = 0;
    this.frame = requestAnimationFrame(loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  /** 들어가기 연출. targets: 활동 별이 정렬될 화면 자리(월별 화면과 같은 자리) */
  /** hold: 별이 가운데에 도착해 빛을 머금기 시작할 때(그 사이에 기수 화면을 준비) */
  enter(i: number, targets: Map<string, { x: number; y: number }>, done: () => void, hold?: () => void) {
    const c = this.clusters[i];
    if (!c) return;
    this.phase = { kind: "enter", i, t0: performance.now(), from: { x: c.cx, y: c.cy }, targets, done, hold, trail: [], fired: false, held: false };
    this.start();
  }
  /** 나오기 연출: 뒤로 물러나며 원래 구도, 들어갔던 대표 별이 잠깐 밝아짐 */
  exit(i: number) {
    const c = this.clusters[i];
    if (c) c.flash = 1;
    this.phase = { kind: "exit", i, t0: performance.now() };
    this.start();
  }

  private project(c: Cluster, p: { x: number; y: number; z: number }) {
    const yaw = c.angle + this.yaw;
    const pitch = BASE_PITCH + this.pitch;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const x1 = p.x * cy + p.z * sy;
    const z1 = -p.x * sy + p.z * cy;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y2 = p.y * cp - z1 * sp;
    const z2 = p.y * sp + z1 * cp;
    const cr = Math.cos(c.roll);
    const sr = Math.sin(c.roll);
    const x3 = x1 * cr - y2 * sr;
    const y3 = x1 * sr + y2 * cr;
    const k = FOCAL / (FOCAL + z2);
    return { x: x3 * k, y: y3 * k, z: z2, k };
  }

  /** 가만히 돌 때는 초당 24장(휴대폰 20장)만: 회전 · 반짝임이 아주 느려서 눈으로는 같고 일은 절반 이하 */
  private settled() {
    if (this.phase || performance.now() - this.lastDrag < 400) return false;
    return this.clusters.every((c, i) => {
      const still = this.reduced || this.hover === i || this.focus === i;
      return Math.abs((still ? 0 : 1) - c.spin) < 0.01 && Math.abs((this.hover === i || this.focus === i ? 1 : 0) - c.boost) < 0.01 && c.flash === 0;
    });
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

    this.clusters.forEach((c, i) => {
      // 회전: 올리거나 초점이 가면 부드럽게 멈춤(모션 줄이기는 늘 멈춤)
      const still = this.reduced || this.hover === i || this.focus === i || ph?.kind === "enter";
      c.spin += ((still ? 0 : 1) - c.spin) * Math.min(1, dt * 4);
      c.angle += SPIN * c.spin * dt;
      c.boost += ((this.hover === i || this.focus === i ? 1 : 0) - c.boost) * Math.min(1, dt * 6);
      c.flash = Math.max(0, c.flash - dt / 1.4);

      // 이 별무리의 연출 상태
      let alpha = 1;
      let scale = 1;
      let shiftX = 0;
      let shiftY = 0;
      let collapse = 0; // 들어가는 별무리: 활동 별이 대표 별로 접힘(0 ~ 1)
      let repAt: { x: number; y: number } | null = null;
      let repAlpha = 1;
      let repSize = 1;
      let unfold = -1; // 0 ~ 1: 활동 별이 펼쳐짐
      if (ph?.kind === "enter") {
        const fly = clamp(e / ENTER.fly, 0, 1);
        const open = clamp((e - ENTER.fly - ENTER.hold) / ENTER.open, 0, 1);
        if (i === ph.i) {
          const k = ease(fly);
          const to = { x: this.w / 2, y: this.h / 2 };
          // 살짝 휜 길(위쪽으로 부풀린 2차 곡선)
          const mx = (ph.from.x + to.x) / 2;
          const my = (ph.from.y + to.y) / 2 - Math.hypot(to.x - ph.from.x, to.y - ph.from.y) * 0.22;
          repAt = {
            x: (1 - k) * (1 - k) * ph.from.x + 2 * (1 - k) * k * mx + k * k * to.x,
            y: (1 - k) * (1 - k) * ph.from.y + 2 * (1 - k) * k * my + k * k * to.y,
          };
          if (fly < 1) ph.trail.push({ x: repAt.x, y: repAt.y, t: now });
          collapse = ease(clamp(e / (ENTER.fly * 0.8), 0, 1));
          const hold = clamp((e - ENTER.fly) / ENTER.hold, 0, 1);
          repSize = 1 + 0.35 * Math.sin(Math.PI * hold * 0.5) + open * 0.6;
          repAlpha = 1 - easeOut(open);
          unfold = open;
        } else {
          const k = ease(fly);
          alpha = 1 - 0.85 * k - 0.15 * open;
          scale = 1 - 0.14 * k;
          shiftX = (c.cx - this.w / 2) * 0.08 * k;
          shiftY = (c.cy - this.h / 2) * 0.08 * k;
        }
      } else if (ph?.kind === "exit") {
        const k = easeOut(clamp(e / EXIT_MS, 0, 1));
        alpha = k;
        scale = 1.18 - 0.18 * k;
      }
      if (alpha <= 0.01) return;
      const cx = c.cx + shiftX;
      const cy = c.cy + shiftY;
      const R = c.r * scale;

      // 별 · 선 자리
      const proj = c.pts.map((p) => {
        const q = this.project(c, p);
        let x = cx + q.x * R;
        let y = cy + q.y * R;
        let a = alpha * (0.55 + 0.45 * clamp(1 - (q.z + 1) / 2, 0, 1));
        let size = q.k;
        if (repAt && unfold < 0.0001) {
          // 대표 별로 접히며 함께 날아감
          x += (repAt.x - x) * collapse;
          y += (repAt.y - y) * collapse;
          a *= 1 - collapse;
        }
        if (unfold > 0) {
          // 깊이 차이를 두고 펼쳐져 월별 자리로
          const target = ph?.kind === "enter" ? ph.targets.get(p.id) : undefined;
          const delay = clamp((q.z + 1) / 2, 0, 1) * 0.35;
          const u = easeOut(clamp((unfold - delay) / 0.65, 0, 1));
          const from = repAt!;
          x = from.x + ((target?.x ?? from.x) - from.x) * u;
          y = from.y + ((target?.y ?? from.y) - from.y) * u;
          a = u;
          size = 0.5 + 0.5 * u;
        }
        return { p, x, y, z: q.z, a, size };
      });
      if (unfold < 0 || unfold === 0) {
        // 연결선(일부만, 아주 은은하게)
        ctx.globalAlpha = 0.12 * alpha * (1 - collapse);
        ctx.strokeStyle = this.p.ivory;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (const [a, b] of c.lines) {
          ctx.moveTo(proj[a]!.x, proj[a]!.y);
          ctx.lineTo(proj[b]!.x, proj[b]!.y);
        }
        ctx.stroke();
      }
      // 먼 별부터
      proj.sort((a, b) => b.z - a.z);
      for (const s of proj) {
        if (s.a <= 0.01) continue;
        const pulse = this.reduced ? 0.85 : 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / s.p.tw + s.p.ph));
        const glow = this.reduced ? 1 : 0.85 + 0.27 * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / s.p.tw2 + s.p.ph * 1.3));
        const base = s.p.tier === 1 ? 34 : s.p.tier === 2 ? 22 : 16;
        const h = base * s.size * glow;
        ctx.globalAlpha = s.a * pulse;
        ctx.drawImage(s.p.tier === 1 ? S.halo1 : S.halo, s.x - h / 2, s.y - h / 2, h, h);
        const d = (s.p.tier === 1 ? 7 : s.p.tier === 2 ? 5.5 : 4.4) * s.size * 1.8;
        if (s.p.upcoming) {
          ctx.globalAlpha = s.a * (0.6 + 0.4 * pulse);
          ctx.strokeStyle = this.p.ivory;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, d * 0.28, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.globalAlpha = s.a * (0.65 + 0.35 * pulse);
          ctx.drawImage(S.core, s.x - d / 2, s.y - d / 2, d, d);
        }
      }

      // 대표 별(회전 중심 = 입구): 올리면 · 나올 때 더 밝게
      const rx = repAt?.x ?? cx;
      const ry = repAt?.y ?? cy;
      const lift = 1 + c.boost * 0.35 + c.flash * 0.6;
      const rs = Math.min(150, R * 0.62) * repSize * (1 + c.boost * 0.12 + c.flash * 0.25);
      ctx.globalAlpha = Math.min(1, alpha * repAlpha * (this.reduced ? 0.92 : 0.85 + 0.15 * Math.sin(t * 1.3 + i)) * lift);
      ctx.drawImage(S.rep, rx - rs / 2, ry - rs / 2, rs, rs);
    });

    if (ph?.kind === "enter") {
      // 빛 꼬리: 지나간 자리부터 사라짐
      ph.trail = ph.trail.filter((p) => now - p.t < 280);
      for (let k = 1; k < ph.trail.length; k++) {
        const a = ph.trail[k - 1]!;
        const b = ph.trail[k]!;
        const life = 1 - (now - b.t) / 280;
        ctx.globalAlpha = 0.55 * life;
        ctx.strokeStyle = this.p.ivory;
        ctx.lineWidth = 0.6 + 2.6 * life;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      // 광채가 화면 바깥으로 넓어지는 빛은 DOM 한 장(.bloom, transform · opacity만)으로 그린다
      if (e >= ENTER.fly && !ph.held) {
        ph.held = true;
        ph.hold?.();
      }
      if (e >= ENTER.fly + ENTER.hold + ENTER.open && !ph.fired) {
        ph.fired = true;
        this.phase = null;
        this.stop();
        ph.done();
      }
    } else if (ph?.kind === "exit" && e > EXIT_MS) {
      this.phase = null;
    }
    ctx.globalAlpha = 1;
  }
}

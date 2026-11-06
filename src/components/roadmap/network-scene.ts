// SCR-P05 전체 활동 기록: 작은 점과 가는 선이 하나의 큰 구형 공간을 이루는 입체 연결망(캔버스 2D, 의존성 없음).
// 점 = 활동(기수마다 조금 큰 대표 점 하나), 선 = 같은 기수 안의 가까운 점끼리 일부만. 구 껍데기 · 격자 없이 안쪽은 비워 둔다.
// 앞쪽 점 · 선은 선명하고 크게, 뒤쪽은 작고 옅게(블러 없이 원근 + 가림 순서).
// 세 가지 모습을 같은 점으로 잇는다: 요약 타임라인의 평면 점(flat) → 구(globe) → 기수 타임라인(line, 월 선택 · 한 달).
// 배치는 기수 번호 · 활동 id로만 정해서 새로고침 · 활동 추가에도 자리가 섞이지 않는다.

export type NetPalette = { dot: string; line: string; faint: string; bg: string };
export type NetTerm = { term: number; items: { id: string; u: number }[] };
/** 요약 화면의 점(화면 좌표): 이 자리에서 구로 퍼지기 시작한다 */
export type DotStart = { id: string; x: number; y: number };
export type ScreenPt = { x: number; y: number; z: number; front: number };
/** 기수 타임라인 위 카메라: u = 화면 가운데에 오는 위치(0 ~ 1), s = 확대 배율 */
export type LineCam = { u: number; s: number };

type V3 = [number, number, number];
type Node = { id: string; ti: number; rep: boolean; decor: boolean; p: V3; u: number; off: number; start: { x: number; y: number } | null; sx: number; sy: number; sz: number; sf: number };
type Anim = { t0: number; ms: number; step: (k: number) => void; done?: () => void };

const TAU = Math.PI * 2;
const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
function hash(s: string, k: number) {
  let h = 2166136261 ^ k;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** 방향 c 둘레 각도 ang 안의 한 점(방위 az) */
function around(c: V3, ang: number, az: number): V3 {
  const up: V3 = Math.abs(c[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = norm(cross(c, up));
  const e2 = cross(c, e1);
  const s = Math.sin(ang);
  return norm([c[0] * Math.cos(ang) + (e1[0] * Math.cos(az) + e2[0] * Math.sin(az)) * s, c[1] * Math.cos(ang) + (e1[1] * Math.cos(az) + e2[1] * Math.sin(az)) * s, c[2] * Math.cos(ang) + (e1[2] * Math.cos(az) + e2[2] * Math.sin(az)) * s]);
}
function rgba(hex: string, a: number) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1).toFixed(3)})`;
}

export class NetworkScene {
  private ctx: CanvasRenderingContext2D;
  private nodes: Node[] = [];
  private edges: [number, number][] = [];
  private reps: number[] = []; // 기수 i의 대표 점
  private termList: number[];
  private w = 1;
  private h = 1;
  private dpr = 1;
  private bars = { top: 64, bottom: 28 };
  private yaw = 0.4;
  private pitch = -0.18;
  private spin = 1;
  private spinTo = 1;
  private hover: number | null = null;
  private open: number | null = null;
  private zoom = 1; // 구 확대(기수로 다가갈 때)
  private formK = 1; // 0 = 요약 평면, 1 = 구
  private lineK = 0; // 0 = 구, 1 = 기수 타임라인
  private cam: LineCam = { u: 0.5, s: 1 };
  private camFrom: LineCam = { u: 0.5, s: 1 };
  private camTo: LineCam | null = null;
  private camT0 = 0;
  private camMs = 0;
  private saved = { yaw: 0, pitch: 0 };
  private anims: Anim[] = [];
  private raf = 0;
  private last = 0;
  private dirty = true;
  frameHook: (() => void) | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private pal: NetPalette,
    terms: NetTerm[],
    private opts: { reduced: boolean; mobile: boolean },
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.termList = terms.map((t) => t.term);
    const n = Math.max(1, terms.length);
    // 기수마다 구 위의 한 구역(골고루 퍼지게), 구역 반경은 기수 수에 맞춰
    const spread = clamp(1.9 / Math.sqrt(n), 0.55, 0.95);
    const centers: V3[] = terms.map((t, i) => {
      const k = (i + 0.5) / n;
      const phi = Math.acos(1 - 2 * k);
      const th = i * 2.39996 + hash(String(t.term), 1) * 0.6;
      return [Math.sin(phi) * Math.cos(th), Math.cos(phi) * 0.9, Math.sin(phi) * Math.sin(th)];
    });
    terms.forEach((t, ti) => {
      const c = norm(centers[ti]!);
      this.reps[ti] = this.nodes.length;
      this.nodes.push(this.mk(`rep:${t.term}`, ti, true, false, c, 0.5));
      for (const it of t.items) {
        const ang = spread * Math.sqrt(0.06 + 0.94 * hash(it.id, 2));
        const r = 0.9 + 0.14 * hash(it.id, 4);
        const d = around(c, ang, hash(it.id, 3) * TAU);
        this.nodes.push(this.mk(it.id, ti, false, false, [d[0] * r, d[1] * r, d[2] * r], it.u));
      }
    });
    // 빈 곳을 느슨하게 채우는 옅은 점(데이터 아님): 구 전체가 하나의 공간으로 보이게, 너무 촘촘하지 않게
    const decorN = opts.mobile ? 46 : 70;
    for (let i = 0; i < decorN; i++) {
      const k = (i + 0.5) / decorN;
      const phi = Math.acos(1 - 2 * k);
      const th = i * 2.39996;
      const d = norm([Math.sin(phi) * Math.cos(th) + (hash(`d${i}`, 1) - 0.5) * 0.25, Math.cos(phi) + (hash(`d${i}`, 2) - 0.5) * 0.25, Math.sin(phi) * Math.sin(th)]);
      if (centers.some((c) => dist(norm(c), d) < spread * 0.75)) continue;
      const r = 0.92 + 0.1 * hash(`d${i}`, 3);
      this.nodes.push(this.mk(`d${i}`, -1, false, true, [d[0] * r, d[1] * r, d[2] * r], 0));
    }
    // 선: 같은 무리 안 가까운 점 1 ~ 2개만(일부는 건너뛰어 그물처럼 촘촘해지지 않게), 대표 점은 가까운 4 ~ 5개와
    const seen = new Set<string>();
    const link = (a: number, b: number) => {
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (a === b || seen.has(key)) return;
      seen.add(key);
      this.edges.push([a, b]);
    };
    this.nodes.forEach((nd, i) => {
      const group = this.nodes.map((m, j) => ({ m, j })).filter(({ m, j }) => j !== i && m.ti === nd.ti && m.decor === nd.decor);
      const near = group.map(({ m, j }) => ({ j, d: dist(nd.p, m.p) })).sort((a, b) => a.d - b.d);
      const k = nd.rep ? 5 : hash(nd.id, 5) < 0.35 ? 1 : 2;
      near
        .slice(0, k)
        .filter((q) => q.d < (nd.decor ? 0.5 : 0.62))
        .forEach((q) => link(i, q.j));
    });
  }
  private mk(id: string, ti: number, rep: boolean, decor: boolean, p: V3, u: number): Node {
    return { id, ti, rep, decor, p, u, off: (hash(id, 7) - 0.5) * 2, start: null, sx: 0, sy: 0, sz: 0, sf: 1 };
  }

  get vertical() {
    return this.w < 760;
  }
  indexOf(term: number) {
    return this.termList.indexOf(term);
  }

  /* ── 화면 ── */
  layout(w: number, h: number, dpr: number, bars: { top: number; bottom: number }) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.bars = bars;
    this.dpr = Math.min(dpr, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.dirty = true;
  }
  private center() {
    return { x: this.w / 2, y: (this.bars.top + this.h - this.bars.bottom) / 2 };
  }
  /** 구 반지름(px): 화면 안에 여백을 두고 */
  private radius() {
    const usableH = this.h - this.bars.top - this.bars.bottom;
    return Math.min(usableH * 0.4, this.w * (this.vertical ? 0.4 : 0.3));
  }
  private rot(p: V3): V3 {
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const x1 = p[0] * cy + p[2] * sy;
    const z1 = -p[0] * sy + p[2] * cy;
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    return [x1, p[1] * cp - z1 * sp, p[1] * sp + z1 * cp];
  }
  /** 구 위 점 → 화면(원근). z가 클수록 앞 */
  private proj(p: V3) {
    const q = this.rot(p);
    const D = 3.4 / this.zoom;
    const f = 3.4 / (D - q[2]);
    const c = this.center();
    const R = this.radius();
    return { x: c.x + q[0] * R * f, y: c.y - q[1] * R * f, z: q[2], f };
  }

  /* ── 기수 타임라인(2D) ── */
  private linePx() {
    return this.vertical ? this.h - this.bars.top - this.bars.bottom - 140 : this.w * 0.8;
  }
  private linePoint(u: number, cam: LineCam) {
    const c = this.center();
    const along = (u - cam.u) * this.linePx() * cam.s;
    return this.vertical ? { x: this.w * 0.24, y: c.y + 10 + along } : { x: c.x + along, y: c.y + 36 };
  }
  pointOn(_i: number, u: number): ScreenPt {
    const p = this.linePoint(u, this.cam);
    return { ...p, z: 1, front: 1 };
  }
  pointAt(_i: number, u: number, cam: LineCam): ScreenPt {
    return { ...this.linePoint(u, cam), z: 1, front: 1 };
  }
  /** 한 달 화면에서 이름표가 점에서 떨어질 기본 거리(px) */
  halfPx(cam?: LineCam) {
    void cam;
    return 8;
  }
  spanCam(span: [number, number] | null): LineCam {
    if (!span) return { u: 0.5, s: 1 };
    const seg = span[1] - span[0];
    return { u: (span[0] + span[1]) / 2, s: clamp((this.vertical ? 0.78 : 0.64) / seg, 1, 40) };
  }
  focusSpan(span: [number, number] | null, ms: number) {
    const to = this.spanCam(span);
    if (this.opts.reduced || ms <= 0) {
      this.cam = to;
      this.camTo = null;
      this.invalidate();
      return;
    }
    this.camFrom = { ...this.cam };
    this.camTo = to;
    this.camT0 = performance.now();
    this.camMs = ms;
    this.kick();
  }

  /* ── 구: 대표 점 · 기수명 자리 ── */
  labelAnchor(i: number): ScreenPt {
    const n = this.nodes[this.reps[i]!]!;
    return { x: n.sx, y: n.sy, z: n.sz, front: clamp(0.5 + n.sz * 0.5, 0, 1) };
  }
  /** 기수명이 나타날 바깥 여백 자리: 대표 점에서 구 바깥쪽으로 */
  calloutAt(i: number) {
    const a = this.labelAnchor(i);
    const c = this.center();
    const R = this.radius();
    let dx = a.x - c.x;
    let dy = a.y - c.y;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    // 휴대폰: 좌우 여백이 좁아 구 아래 가운데에(선은 대표 점에서 그곳으로)
    if (this.vertical) return { x: c.x, y: Math.min(this.h - this.bars.bottom - 30, c.y + R * 1.1 + 40), side: "center" as const, from: a };
    const side: "left" | "right" | "center" = dx >= 0 ? "right" : "left";
    const out = R * 1.12 + 36;
    const x = clamp(c.x + dx * out, 16, this.w - 16);
    const y = clamp(c.y + dy * out * 0.9, this.bars.top + 24, this.h - this.bars.bottom - 24);
    return { x, y, side, from: a };
  }
  hitTest(x: number, y: number): number | null {
    let best: number | null = null;
    let bestD = 18;
    for (const n of this.nodes) {
      if (n.decor || n.sz < (n.rep ? -0.5 : -0.35)) continue;
      const d = Math.hypot(n.sx - x, n.sy - y) - (n.rep ? 8 : 0);
      if (d < bestD) {
        bestD = d;
        best = n.ti;
      }
    }
    return best;
  }
  termAt(i: number) {
    return this.termList[i];
  }

  /* ── 움직임 ── */
  setHover(i: number | null) {
    if (this.hover === i) return;
    this.hover = i;
    this.spinTo = i === null && this.open === null ? 1 : 0;
    this.invalidate();
  }
  drag(dx: number, dy: number) {
    if (this.open !== null) return;
    this.yaw += dx * 0.006;
    this.pitch = clamp(this.pitch + dy * 0.004, -0.8, 0.8);
    this.dirty = true;
  }
  private animate(ms: number, step: (k: number) => void, done?: () => void) {
    if (this.opts.reduced || ms <= 0) {
      step(1);
      done?.();
      this.invalidate();
      return;
    }
    this.anims.push({ t0: performance.now(), ms, step, done });
    this.kick();
  }

  /** 요약 타임라인의 점들이 앞뒤 깊이를 가지며 퍼져 구가 된다 */
  formFrom(starts: DotStart[], ms: number, done?: () => void) {
    const byId = new Map(starts.map((s) => [s.id, s]));
    for (const n of this.nodes) {
      const s = byId.get(n.id);
      n.start = s ? { x: s.x, y: s.y } : null;
    }
    this.spin = 0;
    this.spinTo = 0;
    this.formK = 0;
    this.animate(
      ms,
      (k) => (this.formK = k),
      () => {
        this.formK = 1;
        for (const n of this.nodes) n.start = null;
        this.spinTo = this.hover === null ? 1 : 0;
        done?.();
      },
    );
  }

  /** 기수 선택: 그 무리가 앞으로 돌아오며 카메라가 다가가고, 점과 선이 타임라인으로 재배치된다 */
  unfold(i: number, ms: number, done?: () => void) {
    this.open = i;
    this.hover = null;
    this.spinTo = 0;
    this.spin = 0;
    this.saved = { yaw: this.yaw, pitch: this.pitch };
    this.cam = { u: 0.5, s: 1 };
    // 대표 점이 정면(z 최대)에 오는 각도
    const p = this.nodes[this.reps[i]!]!.p;
    const yawTo = Math.atan2(-p[0], p[2]);
    const pitchTo = clamp(Math.atan2(p[1], Math.hypot(p[0], p[2])), -0.9, 0.9);
    let dy = yawTo - this.yaw;
    dy = ((((dy + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    const y0 = this.yaw;
    const p0 = this.pitch;
    this.animate(
      ms,
      (k) => {
        const a = easeIO(Math.min(1, k / 0.55));
        this.yaw = y0 + dy * a;
        this.pitch = p0 + (pitchTo - p0) * a;
        this.zoom = 1 + 0.5 * a;
        this.lineK = easeIO(clamp((k - 0.35) / 0.65, 0, 1));
      },
      () => {
        this.lineK = 1;
        done?.();
      },
    );
  }
  /** 기수 → 구: 짧게. 들어가기 전 각도로 돌아간다 */
  fold(ms: number, done?: () => void) {
    if (this.open === null) return done?.();
    const y0 = this.yaw;
    const p0 = this.pitch;
    const s = this.saved;
    const c0 = { ...this.cam };
    this.camTo = null;
    this.animate(
      ms,
      (k) => {
        const a = ease(k);
        this.lineK = 1 - a;
        this.yaw = y0 + (s.yaw - y0) * a;
        this.pitch = p0 + (s.pitch - p0) * a;
        this.zoom = 1.5 - 0.5 * a;
        this.cam = { u: c0.u + (0.5 - c0.u) * a, s: c0.s + (1 - c0.s) * a };
      },
      () => {
        this.open = null;
        this.lineK = 0;
        this.zoom = 1;
        this.cam = { u: 0.5, s: 1 };
        this.spinTo = this.hover === null ? 1 : 0;
        done?.();
      },
    );
  }

  /* ── 그리기 ── */
  private kick() {
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }
  start() {
    this.last = performance.now();
    this.kick();
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  invalidate() {
    this.dirty = true;
    this.kick();
  }
  private tick = (now: number) => {
    this.raf = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    let busy = false;
    if (!this.opts.reduced) {
      this.spin += (this.spinTo - this.spin) * Math.min(1, dt * 4);
      if (this.open === null && this.spin > 0.002) {
        this.yaw += dt * 0.06 * this.spin;
        this.dirty = true;
        busy = true;
      }
      if (Math.abs(this.spinTo - this.spin) > 0.002) busy = true;
    }
    if (this.anims.length) {
      busy = true;
      this.dirty = true;
      this.anims = this.anims.filter((a) => {
        const k = Math.min(1, (now - a.t0) / a.ms);
        a.step(k);
        if (k >= 1) a.done?.();
        return k < 1;
      });
    }
    if (this.camTo) {
      busy = true;
      const k = ease(Math.min(1, (now - this.camT0) / this.camMs));
      this.cam = { u: this.camFrom.u + (this.camTo.u - this.camFrom.u) * k, s: this.camFrom.s + (this.camTo.s - this.camFrom.s) * k };
      if (k >= 1) this.camTo = null;
      this.dirty = true;
    }
    if (this.dirty) {
      this.draw();
      this.dirty = false;
      this.frameHook?.();
    }
    if (busy) this.kick();
  };
  get moving() {
    return this.anims.length > 0 || this.camTo !== null;
  }

  private draw() {
    const ctx = this.ctx;
    const { dot, line, faint } = this.pal;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    const lineK = this.lineK;
    const open = this.open;
    const focus = open ?? this.hover;
    // 이 기수 타임라인에서 달 점 자리(활동 점들이 잇는 곳)
    const zoomed = clamp((this.cam.s - 1) / 3, 0, 1); // 한 달로 다가갈수록 점이 길 위로 모인다
    // 1) 점 위치
    for (const n of this.nodes) {
      const pr = this.proj(n.p);
      let x = pr.x;
      let y = pr.y;
      if (this.formK < 1 && n.start) {
        // 앞쪽 점부터 먼저 떠난다(깊이 차이)
        const lag = (1 - (pr.z + 1) / 2) * 0.35;
        const k = easeIO(clamp((this.formK - lag) / (1 - lag), 0, 1));
        x = n.start.x + (x - n.start.x) * k;
        y = n.start.y + (y - n.start.y) * k;
      }
      if (lineK > 0 && open !== null && n.ti === open) {
        const t = n.rep ? this.linePoint(0.5, this.cam) : this.linePoint(n.u, this.cam);
        // 월 선택 화면: 활동 점은 길 양옆으로 조금 흩어져 작은 연결망, 한 달 화면: 길 위 날짜 자리
        const offPx = n.rep ? 0 : n.off * 26 * (1 - zoomed);
        const tx = this.vertical ? t.x + offPx : t.x;
        const ty = this.vertical ? t.y : t.y + offPx;
        const lag = n.rep ? 0 : hash(n.id, 9) * 0.25;
        const k = easeIO(clamp((lineK - lag) / (1 - lag), 0, 1));
        x += (tx - x) * k;
        y += (ty - y) * k;
      }
      n.sx = x;
      n.sy = y;
      n.sz = pr.z;
      n.sf = pr.f;
    }
    const alphaOf = (n: Node) => {
      let a = 0.18 + 0.82 * Math.pow((n.sz + 1) / 2, 1.4); // 앞 1, 뒤 0.18
      if (n.decor) a *= 0.45;
      if (this.formK < 1 && !n.start) a *= ease(clamp((this.formK - 0.3) / 0.7, 0, 1));
      if (focus !== null) {
        if (n.ti === focus) a = Math.max(a, open !== null ? 1 : 0.55 + 0.45 * a);
        else a *= open !== null ? 1 - 0.9 * lineK : 0.45;
      }
      if (open !== null && n.ti === open) a = a + (1 - a) * lineK;
      return a;
    };
    // 2) 선(가까운 것끼리 일부): 뒤에서 앞으로
    const order = this.edges.map((e, k) => ({ k, z: (this.nodes[e[0]]!.sz + this.nodes[e[1]]!.sz) / 2 })).sort((a, b) => a.z - b.z);
    ctx.lineCap = "round";
    for (const { k } of order) {
      const [ia, ib] = this.edges[k]!;
      const a = this.nodes[ia]!;
      const b = this.nodes[ib]!;
      let al = Math.min(alphaOf(a), alphaOf(b)) * 0.55;
      if (open !== null && a.ti === open) al *= 1 - lineK; // 재배치되는 동안 구의 선은 사라지고 길의 선으로
      if (this.formK < 1) al *= ease(clamp((this.formK - 0.55) / 0.45, 0, 1)); // 퍼지는 동안 점 먼저, 선은 자리를 잡은 뒤
      if (al < 0.02) continue;
      const hi = focus !== null && a.ti === focus && open === null;
      ctx.strokeStyle = rgba(a.decor ? faint : line, al);
      ctx.lineWidth = (hi ? 1.2 : 0.8) * (0.7 + 0.3 * ((a.sz + b.sz) / 2 + 1));
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    // 2-1) 기수 타임라인: 가는 길 하나 + 활동 점에서 길로 이어지는 짧은 선
    if (open !== null && lineK > 0) {
      const a0 = this.linePoint(0, this.cam);
      const a1 = this.linePoint(1, this.cam);
      ctx.strokeStyle = rgba(line, 0.85 * lineK);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(a1.x, a1.y);
      ctx.stroke();
      ctx.strokeStyle = rgba(line, 0.45 * lineK * (1 - zoomed));
      ctx.lineWidth = 0.8;
      for (const n of this.nodes) {
        if (n.ti !== open || n.rep) continue;
        const t = this.linePoint(n.u, this.cam);
        ctx.beginPath();
        ctx.moveTo(n.sx, n.sy);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }
    }
    // 3) 점: 뒤에서 앞으로(앞 점이 뒤 점을 가린다)
    const ns = [...this.nodes].sort((a, b) => a.sz - b.sz);
    for (const n of ns) {
      const al = alphaOf(n);
      if (al < 0.02) continue;
      const depth = 0.55 + 0.45 * ((n.sz + 1) / 2);
      let r = (n.rep ? 6.5 : n.decor ? 1.8 : 2.8) * depth * (0.85 + 0.15 * n.sf);
      if (open !== null && n.ti === open) r = r + ((n.rep ? 0 : 3.6 + zoomed * 1.2) - r) * lineK * (n.rep ? 1 : 0.6);
      if (n.rep && open !== null && n.ti === open) {
        // 펼쳐지면 대표 점은 길 가운데에서 사라진다(달 점이 대신)
        if (lineK > 0.9) continue;
        r *= 1 - lineK;
      }
      if (focus !== null && n.ti === focus && open === null) r *= n.rep ? 1.25 : 1.12;
      ctx.fillStyle = rgba(n.decor ? faint : dot, al);
      ctx.beginPath();
      ctx.arc(n.sx, n.sy, Math.max(0.6, r), 0, TAU);
      ctx.fill();
      if (n.rep && focus === n.ti && open === null) {
        ctx.fillStyle = rgba(dot, 0.12);
        ctx.beginPath();
        ctx.arc(n.sx, n.sy, r * 3.2, 0, TAU);
        ctx.fill();
      }
    }
    // 4) 바깥 여백 기수명으로 잇는 가는 선(올렸을 때)
    if (this.hover !== null && open === null && this.formK >= 1) {
      const c = this.calloutAt(this.hover);
      ctx.strokeStyle = rgba(dot, 0.8);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c.from.x, c.from.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
    // 5) 바닥에 아주 옅은 그림자(공간이 떠 있는 느낌)
    if (open === null || lineK < 1) {
      const c = this.center();
      const R = this.radius();
      ctx.save();
      ctx.translate(c.x, c.y + R * 1.16);
      ctx.scale(1, 0.12);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.85);
      g.addColorStop(0, rgba(line, 0.22 * (1 - lineK)));
      g.addColorStop(1, rgba(line, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-R, -R, R * 2, R * 2);
      ctx.restore();
    }
  }

  dispose() {
    this.stop();
  }
}

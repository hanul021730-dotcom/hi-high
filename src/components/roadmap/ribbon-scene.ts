// SCR-P05 전체 활동 기록: 기수마다 리본 하나가 느슨하게 얽혀 하나의 큰 구를 이루는 3D 장면(three.js).
// 리본 = 폭과 약간의 두께가 있는 띠(윗면 · 아랫면 · 양옆). 매트한 재질 + 부드러운 빛 + 겹침 그림자.
// 상태 세 가지를 같은 리본 위에서 이어 바꾼다: 요약의 납작한 두 줄(flat) → 구(loop) → 기수 타임라인(line).
// 배치는 기수 번호 · 순서로만 정해서 새로고침 · 활동 추가에도 리본 자리가 바뀌지 않는다.
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

export type RibbonPalette = { lime: string; sage: string; ivory: string; moss: string; shade: string };
/** 요약 화면 리본 한 줄(화면 좌표)과 모양 값: 이 자리에서 구로 감기기 시작한다 */
export type FlatStart = { term: number; rect: { left: number; top: number; width: number; height: number }; seed: number; turns: number };
export type ScreenPt = { x: number; y: number; z: number; front: number };

const S = 241; // 리본 한 줄의 마디 수
const FOV = 32;
const TAN = Math.tan(((FOV / 2) * Math.PI) / 180);
const W_LOOP = 0.1; // 구에서 리본 반폭(구 반지름 1 기준)
const W_LINE = 0.085;
const THICK = 0.011;
const TAU = Math.PI * 2;

const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const hash = (n: number, k: number) => {
  const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

type Frame = { c: Vector3; b: Vector3; n: Vector3; w: number };
type Ribbon = {
  term: number;
  mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  pos: Float32Array;
  nor: Float32Array;
  centers: Vector3[]; // 지금 모양의 가운데 선(리본 자신의 좌표)
  axis: Quaternion; // 구에서 이 리본 고리의 기울기
  phase: number;
  flat: FlatStart | null;
  base: Color;
};
type Anim = { t0: number; ms: number; step: (k: number) => void; done?: () => void };

export class RibbonScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.05, 60);
  private globe = new Group();
  private ribbons: Ribbon[] = [];
  private sun: DirectionalLight;
  private ray = new Raycaster();
  private w = 1;
  private h = 1;
  private bars = { top: 64, bottom: 28 };
  private raf = 0;
  private last = 0;
  private yaw = 0.35;
  private pitch = 0.18;
  private spin = 1; // 1 = 천천히 회전, 0 = 멈춤(올림 · 기수 안)
  private spinTo = 1;
  private hover: number | null = null;
  private anims: Anim[] = [];
  private dirty = true;
  /** 펼쳐진 리본(기수 안) */
  private open: number | null = null;
  private openMix = 0; // 0 = 구, 1 = 타임라인
  private camTo: Vector3 | null = null;
  private camFrom = new Vector3();
  private camT0 = 0;
  private camMs = 0;
  frameHook: (() => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    private palette: RibbonPalette,
    terms: number[],
    private opts: { reduced: boolean; mobile: boolean },
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    // 부드러운 빛: 위(아이보리) · 아래(숲 그늘) 반구광 + 비스듬한 해 한 개(겹침 그림자)
    this.scene.add(new HemisphereLight(new Color(palette.ivory), new Color(palette.moss), 1.6));
    this.scene.add(new AmbientLight(new Color(palette.ivory), 0.55));
    this.sun = new DirectionalLight(new Color(palette.ivory), 2.1);
    this.sun.position.set(2.2, 3.2, 4.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(opts.mobile ? 768 : 1536, opts.mobile ? 768 : 1536);
    this.sun.shadow.radius = 6;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.02;
    const sc = this.sun.shadow.camera;
    sc.left = -2;
    sc.right = 2;
    sc.top = 2;
    sc.bottom = -2;
    sc.near = 1;
    sc.far = 12;
    this.scene.add(this.sun);
    this.scene.add(this.globe);

    const colors = [palette.lime, palette.sage, palette.ivory, palette.moss];
    const order = [...terms].sort((a, b) => a - b);
    order.forEach((term, k) => {
      const geo = new BufferGeometry();
      const pos = new Float32Array(S * 8 * 3);
      const nor = new Float32Array(S * 8 * 3);
      const col = new Float32Array(S * 8 * 3);
      // 윗면은 그 리본 색, 아랫면은 아이보리 쪽, 옆면은 조금 어둡게
      const base = new Color(colors[k % colors.length]);
      const under = base.clone().lerp(new Color(palette.ivory), 0.55);
      const edge = base.clone().multiplyScalar(0.72);
      for (let s = 0; s < S; s++) {
        for (let v = 0; v < 8; v++) {
          const c = v < 2 ? base : v < 4 ? under : edge;
          col.set([c.r, c.g, c.b], (s * 8 + v) * 3);
        }
      }
      const idx: number[] = [];
      // 면: 윗면(0,1) · 아랫면(2,3) · 옆(4,5) · 옆(6,7)
      for (let s = 0; s < S - 1; s++) {
        for (const [a, b] of [
          [0, 1],
          [3, 2],
          [5, 4],
          [7, 6],
        ] as const) {
          const i0 = s * 8 + a;
          const i1 = s * 8 + b;
          const j0 = i0 + 8;
          const j1 = i1 + 8;
          idx.push(i0, j0, i1, i1, j0, j1);
        }
      }
      geo.setIndex(idx);
      geo.setAttribute("position", new BufferAttribute(pos, 3));
      geo.setAttribute("normal", new BufferAttribute(nor, 3));
      geo.setAttribute("color", new BufferAttribute(col, 3));
      const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, transparent: true, opacity: 1 });
      const mesh = new Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.index = this.ribbons.length;
      this.globe.add(mesh);
      // 고리마다 다른 기울기(기수 번호로 정함): 골고루 퍼지되 서로 느슨하게 얽히게
      const tilt = 0.55 + hash(term, 1) * 0.5;
      const turn = k * 2.39996 + hash(term, 2) * 0.4;
      const axis = new Quaternion().setFromAxisAngle(new Vector3(Math.cos(turn), 0, Math.sin(turn)), tilt);
      axis.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn * 0.5));
      this.ribbons.push({ term, mesh, pos, nor, centers: Array.from({ length: S }, () => new Vector3()), axis, phase: hash(term, 3) * TAU, flat: null, base });
    });
    this.ribbons.forEach((_, i) => this.build(i, 0, 0));
    this.applyGlobe();
  }

  get count() {
    return this.ribbons.length;
  }
  termAt(i: number) {
    return this.ribbons[i]?.term;
  }
  indexOf(term: number) {
    return this.ribbons.findIndex((r) => r.term === term);
  }

  /* ── 모양 ── */

  /** 구: 기울어진 고리 + 느슨한 출렁임, 한 바퀴에 한 번 완만히 비틀림 */
  private loopFrame(r: Ribbon, u: number, out: Frame) {
    const th = u * TAU;
    const wob = 1 + 0.07 * Math.sin(2 * th + r.phase);
    const lift = 0.2 * Math.sin(2 * th + r.phase * 1.3) + 0.08 * Math.sin(3 * th + r.phase);
    const p = new Vector3(Math.cos(th) * wob, lift, Math.sin(th) * wob).applyQuaternion(r.axis);
    const th2 = th + 0.002;
    const wob2 = 1 + 0.07 * Math.sin(2 * th2 + r.phase);
    const lift2 = 0.2 * Math.sin(2 * th2 + r.phase * 1.3) + 0.08 * Math.sin(3 * th2 + r.phase);
    const p2 = new Vector3(Math.cos(th2) * wob2, lift2, Math.sin(th2) * wob2).applyQuaternion(r.axis);
    const t = p2.sub(p).normalize();
    const o = p.clone().normalize();
    const b0 = new Vector3().crossVectors(t, o).normalize();
    const n0 = new Vector3().crossVectors(b0, t).normalize();
    // 넓은 면이 고리를 따라 완만하게 기울었다 돌아온다(한 바퀴 꼬임 없이, 이음매 없음)
    const a = 0.75 * Math.sin(th + r.phase) + 0.25 * Math.sin(2 * th + r.phase * 0.7);
    out.c.copy(p);
    out.b.copy(b0).multiplyScalar(Math.cos(a)).addScaledVector(n0, Math.sin(a));
    out.n.copy(n0).multiplyScalar(Math.cos(a)).addScaledVector(b0, -Math.sin(a));
    out.w = W_LOOP * (0.9 + 0.1 * Math.cos(3 * th + r.phase));
  }

  /** 기수 타임라인(화면 기준): 가로(휴대폰은 세로)로 완만한 길, 넓은 면이 카메라를 향함 */
  lineLength() {
    const { vw, vh } = this.visible(this.baseDist());
    return this.vertical ? (vh * (this.h - this.bars.top - this.bars.bottom - 150)) / this.h : vw * 0.82;
  }
  get vertical() {
    return this.w < 760;
  }
  private lineFrame(u: number, out: Frame) {
    const L = this.lineLength();
    const along = (u - 0.5) * L;
    const sway = Math.sin(u * TAU * 1.25 + 0.4) * L * 0.014;
    const depth = Math.sin(u * TAU * 0.75) * 0.12;
    const a = 0.28 * Math.sin(u * TAU * 1.5 + 0.8);
    const cy = this.lineCenterY();
    if (this.vertical) {
      out.c.set(sway + this.lineCenterX(), cy - along, depth);
      out.b.set(Math.cos(a), 0, Math.sin(a));
    } else {
      out.c.set(along, cy + sway, depth);
      out.b.set(0, Math.cos(a), Math.sin(a));
    }
    out.n.set(0, 0, 1).addScaledVector(out.b, -out.b.z).normalize();
    out.w = W_LINE * this.lineThin(this.camera.position.z);
  }
  /** 타임라인 세로 위치: 월 이름 · 카드 자리를 남기려고 화면 가운데보다 조금 아래(데스크톱) */
  private lineCenterY() {
    const { vh } = this.visible(this.baseDist());
    const midPx = this.vertical ? (this.bars.top + this.h - this.bars.bottom) / 2 + 20 : (this.bars.top + this.h - this.bars.bottom) / 2 + 30;
    return (0.5 - midPx / this.h) * vh;
  }
  private lineCenterX() {
    const { vw } = this.visible(this.baseDist());
    return -vw * 0.3; // 휴대폰: 왼쪽에 길, 오른쪽에 이름
  }

  /** 요약 화면 리본(화면 좌표)을 세계 좌표로: 카메라 기본 거리에서 z = 0 평면 */
  private flatFrame(f: FlatStart, u: number, out: Frame) {
    const { vw, vh } = this.visible(this.baseDist());
    const sx = (px: number) => (px / this.w - 0.5) * vw;
    const sy = (py: number) => (0.5 - py / this.h) * vh;
    const x = sx(f.rect.left + u * f.rect.width);
    const yPx = f.rect.top + ((30 + Math.sin(u * TAU * 0.9 + f.seed) * 7) / 60) * f.rect.height;
    const a = u * TAU * f.turns + f.seed * 0.7;
    out.c.set(x, sy(yPx), 0);
    out.b.set(0, Math.cos(a), Math.sin(a));
    out.n.set(0, -Math.sin(a), Math.cos(a));
    out.w = ((22 / 60) * f.rect.height * vh) / this.h;
  }

  /** 리본 i의 모양을 다시 만든다. flatMix: 요약 → 구, lineMix: 구 → 타임라인 */
  private build(i: number, flatMix: number, lineMix: number) {
    const r = this.ribbons[i]!;
    const A: Frame = { c: new Vector3(), b: new Vector3(), n: new Vector3(), w: 0 };
    const B: Frame = { c: new Vector3(), b: new Vector3(), n: new Vector3(), w: 0 };
    const toLocal = new Matrix4().copy(this.globe.matrixWorld).invert();
    const rotInv = new Quaternion().copy(this.globe.quaternion).invert();
    const pos = r.pos;
    const nor = r.nor;
    const c = new Vector3();
    const b = new Vector3();
    const n = new Vector3();
    for (let s = 0; s < S; s++) {
      const u = s / (S - 1);
      this.loopFrame(r, u, A);
      let w = A.w;
      c.copy(A.c);
      b.copy(A.b);
      n.copy(A.n);
      const other = flatMix > 0 && r.flat ? "flat" : lineMix > 0 ? "line" : null;
      if (other) {
        const k = other === "flat" ? flatMix : lineMix;
        if (other === "flat") this.flatFrame(r.flat!, u, B);
        else this.lineFrame(u, B);
        // 화면(세계) 좌표 → 구 안쪽 좌표
        B.c.applyMatrix4(toLocal);
        B.b.applyQuaternion(rotInv);
        B.n.applyQuaternion(rotInv);
        // 마디마다 조금씩 늦게 출발: 한쪽 끝부터 감기거나 풀리는 느낌
        const lag = other === "flat" ? u * 0.35 : (1 - u) * 0.3;
        const kk = easeIO(Math.min(1, Math.max(0, (k - lag * (1 - k)) / (1 - lag * (1 - k) + 1e-6))));
        c.lerp(B.c, kk);
        b.lerp(B.b, kk).normalize();
        n.lerp(B.n, kk).normalize();
        w += (B.w - w) * kk;
      }
      // 너비 방향과 면 방향이 서로 수직이 되게 정리
      n.addScaledVector(b, -n.dot(b)).normalize();
      r.centers[s]!.copy(c);
      const o = s * 24;
      const put = (v: number, sx: number, sy: number, nx: Vector3) => {
        pos[o + v * 3] = c.x + b.x * w * sx + n.x * THICK * sy;
        pos[o + v * 3 + 1] = c.y + b.y * w * sx + n.y * THICK * sy;
        pos[o + v * 3 + 2] = c.z + b.z * w * sx + n.z * THICK * sy;
        nor[o + v * 3] = nx.x;
        nor[o + v * 3 + 1] = nx.y;
        nor[o + v * 3 + 2] = nx.z;
      };
      const nn = n.clone().negate();
      const bb = b.clone().negate();
      put(0, 1, 1, n);
      put(1, -1, 1, n);
      put(2, 1, -1, nn);
      put(3, -1, -1, nn);
      put(4, 1, -1, b);
      put(5, 1, 1, b);
      put(6, -1, 1, bb);
      put(7, -1, -1, bb);
    }
    const g = r.mesh.geometry;
    g.attributes.position!.needsUpdate = true;
    g.attributes.normal!.needsUpdate = true;
    g.computeBoundingSphere();
    this.dirty = true;
  }

  /* ── 화면 ── */

  private baseDist() {
    const aspect = this.w / this.h;
    const usable = (this.h - this.bars.top - this.bars.bottom) / this.h;
    const fit = 1.42; // 구 반지름 + 출렁임 + 리본 폭
    return Math.max(fit / (TAN * usable), fit / (TAN * aspect * 0.92));
  }
  private visible(d: number) {
    const vh = 2 * TAN * d;
    return { vh, vw: vh * (this.w / this.h) };
  }

  layout(w: number, h: number, dpr: number, bars: { top: number; bottom: number }) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.bars = bars;
    this.renderer.setPixelRatio(Math.min(dpr, this.opts.mobile ? 1.75 : 2));
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
    if (!this.camTo) this.camera.position.set(0, this.centerShift(), this.baseDist());
    this.camera.lookAt(this.camera.position.x, this.camera.position.y, 0);
    // 펼친 리본은 새 화면 크기에 맞춰 다시
    if (this.open !== null) this.build(this.open, 0, this.openMix);
    this.dirty = true;
  }
  /** 구가 위아래 막대 사이 가운데에 오도록 카메라를 살짝 올리거나 내림 */
  private centerShift() {
    const { vh } = this.visible(this.baseDist());
    return ((this.bars.top - this.bars.bottom) / 2 / this.h) * vh;
  }

  project(p: Vector3): ScreenPt {
    const v = p.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h, z: v.z, front: 0 };
  }
  /** 리본 i의 가운데 선 위 u 지점(화면). front: 앞쪽일수록 1 */
  pointOn(i: number, u: number): ScreenPt {
    const r = this.ribbons[i]!;
    const s = Math.round(Math.min(1, Math.max(0, u)) * (S - 1));
    const wpt = r.centers[s]!.clone().applyMatrix4(r.mesh.matrixWorld);
    const sp = this.project(wpt);
    const toCam = this.camera.position.clone().sub(wpt).normalize();
    const out = wpt.clone().sub(this.globe.position).normalize();
    sp.front = Math.max(0, Math.min(1, 0.5 + 0.5 * out.dot(toCam)));
    return sp;
  }
  /** 구에서 기수 이름을 붙일 자리: 그 리본에서 지금 가장 앞쪽 · 위쪽 */
  labelAnchor(i: number): ScreenPt {
    const r = this.ribbons[i]!;
    let best = 0;
    let bestScore = -Infinity;
    const m = r.mesh.matrixWorld;
    const v = new Vector3();
    for (let s = 0; s < S; s += 6) {
      v.copy(r.centers[s]!).applyMatrix4(m);
      const score = v.z * 1.0 + v.y * 0.35 + Math.sin((s / S) * TAU + r.phase) * 0.05;
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    }
    // 매 프레임 자리가 크게 튀지 않게 이전 자리 근처를 선호
    const prev = r.mesh.userData.anchor as number | undefined;
    if (prev !== undefined) {
      v.copy(r.centers[prev]!).applyMatrix4(m);
      const prevScore = v.z * 1.0 + v.y * 0.35;
      if (prevScore > bestScore - 0.12) best = prev;
    }
    r.mesh.userData.anchor = best;
    return this.pointOn(i, best / (S - 1));
  }

  hitTest(x: number, y: number): number | null {
    this.ray.setFromCamera(new Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1), this.camera);
    const hits = this.ray.intersectObjects(
      this.ribbons.map((r) => r.mesh).filter((m) => m.material.opacity > 0.5),
      false,
    );
    return hits.length ? (hits[0]!.object.userData.index as number) : null;
  }

  /* ── 움직임 ── */

  setHover(i: number | null) {
    if (this.hover === i) return;
    this.hover = i;
    this.spinTo = i === null && this.open === null ? 1 : 0;
    this.tint();
  }
  /** 올린 리본은 또렷하게, 나머지는 살짝 물러나게(펼쳐진 동안은 펼친 리본만) */
  private tint() {
    const focus = this.open ?? this.hover;
    this.ribbons.forEach((r, i) => {
      const m = r.mesh.material;
      const dim = focus !== null && i !== focus;
      m.color.setScalar(dim ? (this.open !== null ? 0.6 : 0.72) : 1);
      m.emissive.copy(r.base).multiplyScalar(focus === i && this.open === null ? 0.12 : 0);
    });
    this.dirty = true;
  }
  drag(dx: number, dy: number) {
    if (this.open !== null) return;
    this.yaw += dx * 0.006;
    this.pitch = Math.max(-0.7, Math.min(0.7, this.pitch + dy * 0.004));
    this.applyGlobe();
  }
  private applyGlobe() {
    this.globe.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    this.globe.updateMatrixWorld(true);
    this.dirty = true;
  }

  private animate(ms: number, step: (k: number) => void, done?: () => void) {
    if (this.opts.reduced || ms <= 0) {
      step(1);
      done?.();
      return;
    }
    this.anims.push({ t0: performance.now(), ms, step, done });
    this.kick();
  }
  private flyCam(to: Vector3, ms: number) {
    if (this.opts.reduced || ms <= 0) {
      this.camTo = null;
      this.camera.position.copy(to);
      this.camera.lookAt(to.x, to.y, 0);
      this.dirty = true;
      return;
    }
    this.camFrom.copy(this.camera.position);
    this.camTo = to.clone();
    this.camT0 = performance.now();
    this.camMs = ms;
    this.kick();
  }

  /** 요약 두 줄에서 시작해 구로 감긴다 */
  formFrom(starts: FlatStart[], ms: number, done?: () => void) {
    for (const r of this.ribbons) r.flat = starts.find((f) => f.term === r.term) ?? null;
    // 처음 열 때는 정해진 각도, 다시 열면 직전 각도 그대로
    this.camera.position.set(0, this.centerShift(), this.baseDist());
    this.camera.lookAt(0, this.centerShift(), 0);
    this.camera.updateMatrixWorld();
    const extra = this.ribbons.map((r) => !r.flat);
    this.ribbons.forEach((r, i) => {
      r.mesh.material.opacity = extra[i] ? 0 : 1;
      this.build(i, r.flat ? 1 : 0, 0);
    });
    this.spin = 0;
    this.spinTo = 0;
    this.animate(
      ms,
      (k) => {
        this.ribbons.forEach((r, i) => {
          if (r.flat) this.build(i, 1 - k, 0);
          else r.mesh.material.opacity = ease(Math.max(0, (k - 0.35) / 0.65));
        });
      },
      () => {
        this.ribbons.forEach((r, i) => {
          r.flat = null;
          r.mesh.material.opacity = 1;
          this.build(i, 0, 0);
        });
        this.spinTo = this.hover === null ? 1 : 0;
        done?.();
      },
    );
  }

  /** 기수 선택: 그 리본이 앞으로 나와 완만한 타임라인으로 풀리고, 나머지는 뒤로 물러난다 */
  unfold(i: number, ms: number, done?: () => void) {
    this.open = i;
    this.spinTo = 0;
    this.spin = 0;
    this.tint();
    const sel = this.ribbons[i]!;
    const back = new Vector3(0, 0, -2.6).applyQuaternion(new Quaternion().copy(this.globe.quaternion).invert());
    const base = new Vector3(0, this.centerShift(), this.baseDist());
    // 카메라는 풀리는 리본의 곡선을 따라 살짝 다가갔다가 타임라인 정면에 선다
    const startAnchor = sel.centers[Math.round((S - 1) * 0.5)]!.clone().applyMatrix4(sel.mesh.matrixWorld);
    this.animate(
      ms,
      (k) => {
        this.openMix = k;
        this.build(i, 0, k);
        this.ribbons.forEach((r, j) => {
          if (j === i) return;
          r.mesh.position.copy(back).multiplyScalar(ease(k));
          r.mesh.material.opacity = 1 - 0.88 * ease(k);
        });
        const arc = Math.sin(Math.PI * k);
        this.camera.position.set(base.x + startAnchor.x * 0.18 * arc, base.y + startAnchor.y * 0.12 * arc, base.z - 0.9 * arc);
        this.camera.lookAt(this.camera.position.x * 0.6, this.camera.position.y, 0);
        this.camera.updateMatrixWorld();
      },
      () => {
        this.openMix = 1;
        this.camera.position.copy(base);
        this.camera.lookAt(base.x, base.y, 0);
        this.dirty = true;
        done?.();
      },
    );
  }
  /** 기수 → 구: 짧게 되감기(긴 역재생 없음). 구의 각도는 들어가기 전 그대로 */
  fold(ms: number, done?: () => void) {
    const i = this.open;
    if (i === null) return done?.();
    const base = new Vector3(0, this.centerShift(), this.baseDist());
    this.flyCam(base, ms * 0.8);
    const from = this.ribbons.map((r) => r.mesh.material.opacity);
    this.animate(
      ms,
      (k) => {
        this.openMix = 1 - k;
        this.build(i, 0, 1 - k);
        this.ribbons.forEach((r, j) => {
          if (j === i) return;
          r.mesh.position.multiplyScalar(1 - ease(k));
          r.mesh.material.opacity = from[j]! + (1 - from[j]!) * ease(k);
        });
      },
      () => {
        this.open = null;
        this.openMix = 0;
        this.ribbons.forEach((r, j) => {
          r.mesh.position.set(0, 0, 0);
          r.mesh.material.opacity = 1;
          this.build(j, 0, 0);
        });
        this.tint();
        this.spinTo = this.hover === null ? 1 : 0;
        done?.();
      },
    );
  }

  /** 타임라인에서 u 구간(월)을 화면에 크게 담는 카메라 자리. null이면 기수 전체 */
  spanCam(span: [number, number] | null): Vector3 {
    const base = new Vector3(0, this.centerShift(), this.baseDist());
    if (!span || this.open === null) return base;
    const L = this.lineLength();
    const mid = ((span[0] + span[1]) / 2 - 0.5) * L;
    const segLen = (span[1] - span[0]) * L;
    const usable = (this.h - this.bars.top - this.bars.bottom) / this.h;
    if (this.vertical) {
      // 세로: 그 달 구간이 쓸 수 있는 높이의 절반쯤, 길은 화면 왼쪽 1/4쯤(오른쪽에 활동 이름)
      const d = Math.min(this.baseDist(), Math.max(1.2, segLen / (2 * TAN * usable * 0.78)));
      const vh = 2 * TAN * d;
      const vw = vh * (this.w / this.h);
      return new Vector3(this.lineCenterX() + vw * 0.33, this.lineCenterY() - mid + ((this.bars.top - this.bars.bottom) / 2 / this.h) * vh, d);
    }
    const d = Math.min(this.baseDist(), Math.max(1.2, segLen / (2 * TAN * (this.w / this.h) * 0.64)));
    const vh = 2 * TAN * d;
    return new Vector3(mid, this.lineCenterY() + ((this.bars.top - this.bars.bottom) / 2 / this.h) * vh, d);
  }
  focusSpan(span: [number, number] | null, ms: number) {
    this.flyCam(this.spanCam(span), ms);
  }
  /** 카메라가 cam 자리에 있을 때 타임라인 리본 반폭(px) */
  halfPx(cam: Vector3) {
    return (W_LINE * this.lineThin(cam.z) * this.h) / (2 * TAN * Math.max(0.1, cam.z));
  }
  /** 가까이 다가갈수록 리본을 가늘게(화면에서 띠가 판처럼 두꺼워지지 않게) */
  private lineThin(camZ: number) {
    return Math.pow(Math.min(1, Math.max(0.05, camZ) / this.baseDist()), 0.8);
  }
  /** 카메라가 cam 자리에 있을 때 리본 i의 u 지점이 보일 화면 위치(도착 전에 이름 배치를 미리 정할 때) */
  pointAt(i: number, u: number, cam: Vector3): ScreenPt {
    const r = this.ribbons[i]!;
    const s = Math.round(Math.min(1, Math.max(0, u)) * (S - 1));
    const wpt = r.centers[s]!.clone().applyMatrix4(r.mesh.matrixWorld);
    const c = this.camera.clone();
    c.position.copy(cam);
    c.lookAt(cam.x, cam.y, 0);
    c.updateMatrixWorld();
    const v = wpt.project(c);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h, z: v.z, front: 1 };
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
    // 천천히 회전(올리면 잦아들고, 기수 안에서는 멈춤)
    if (!this.opts.reduced) {
      this.spin += (this.spinTo - this.spin) * Math.min(1, dt * 4);
      if (this.open === null && this.spin > 0.002) {
        this.yaw += dt * 0.07 * this.spin;
        this.applyGlobe();
        busy = true;
      }
      if (Math.abs(this.spinTo - this.spin) > 0.002) busy = true;
    }
    if (this.anims.length) {
      busy = true;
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
      this.camera.position.lerpVectors(this.camFrom, this.camTo, k);
      this.camera.lookAt(this.camera.position.x, this.camera.position.y, 0);
      if (k >= 1) this.camTo = null;
      if (this.open !== null && this.openMix >= 1 && !this.anims.length) this.build(this.open, 0, 1);
      this.dirty = true;
    }
    if (this.dirty) {
      this.camera.updateMatrixWorld();
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
      this.frameHook?.();
    }
    if (busy) this.kick();
  };
  get moving() {
    return this.anims.length > 0 || this.camTo !== null;
  }

  dispose() {
    this.stop();
    for (const r of this.ribbons) {
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
    }
    this.renderer.dispose();
  }
}

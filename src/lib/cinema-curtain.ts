// SCR-P03 진입 연출: 누른 "활동" 메뉴 자리에서 검은 막이 화면 전체로 쫙 퍼진 뒤 활동 시네마로 넘어간다.
// 막은 페이지가 바뀌어도 남도록 body에 직접 붙이고, 시네마가 뜨면 걷어 낸다.
const CURTAIN_ID = "cinema-curtain";

export function dropCurtain(from: DOMRect): number {
  document.getElementById(CURTAIN_ID)?.remove();
  const el = document.createElement("div");
  el.id = CURTAIN_ID;
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, {
    position: "fixed",
    inset: "0",
    zIndex: "1000",
    background: "color-mix(in srgb, var(--ink) 16%, black)",
    pointerEvents: "none",
  });
  document.body.appendChild(el);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const start = `inset(${from.top}px ${vw - from.right}px ${vh - from.bottom}px ${from.left}px round 999px)`;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduced ? 0 : 700;
  el.animate([{ clipPath: start }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration, easing: "cubic-bezier(0.76, 0, 0.24, 1)", fill: "forwards" });
  // 이동이 실패해도 화면을 가리지 않게
  window.setTimeout(liftCurtain, 6000);
  return duration;
}

export function liftCurtain() {
  const el = document.getElementById(CURTAIN_ID);
  if (!el || el.dataset.lifting) return;
  el.dataset.lifting = "1";
  // 퍼지는 중이면 다 퍼진 뒤에 걷는다
  void Promise.all(el.getAnimations().map((a) => a.finished.catch(() => undefined))).then(() => {
    const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: "forwards" });
    fade.onfinish = () => el.remove();
  });
}

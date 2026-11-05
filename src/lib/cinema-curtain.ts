// SCR-P03 진입 연출: 홈에서 "활동"을 누르면 그 메뉴 자리에서 검은 막이 화면 전체로 부드럽게 퍼지고,
// 이 탭에서 처음이면 가운데 아이보리 HI-HIGH 워드마크(아래 작은 ARCHIVE)가 살짝 커지며 또렷해지고 글자 안으로 옅은 초록빛이 한 번 지나간다.
// 막은 페이지가 바뀌어도 남도록 body에 직접 붙이고, 시네마가 포스터를 준비하면(liftCurtain) 로고가 조금 커지며 사라지는 동시에 막이 걷힌다.
//   막 퍼짐 0.3초 → 로고 0.4초 → 걷힘 0.45초(합 약 1.15초). 이동 · 포스터 로딩은 막이 퍼지는 동안 바로 시작한다.
// 느리면 로고를 그대로 둔 채 "불러오는 중"을 조용히 띄우고(반복 · 연장 연출 없음), 8초 뒤나 다른 주소로 가거나 뒤로 가면 무조건 걷는다.
// 모션 줄이기: 확대 · 빛 없이 짧은 페이드만. 스크롤 잠금은 html[data-intro-lock](pastel.css)이고 막을 걷을 때 반드시 푼다.
const CURTAIN_ID = "cinema-curtain";
const SEEN_KEY = "hihigh-archive-intro";
/** 브라우저 뒤로 · 앞으로 이동 시각(시네마가 돌아온 경우를 알아보려고 상단 메뉴가 적는다) */
export const NAV_POP_KEY = "hihigh-nav-pop";
const EXPAND_MS = 300;
const LOGO_MS = 400;
const EXIT_MS = 450;

let safety = 0;
let waiting = 0;
let minEnd = 0;
const onPop = () => liftCurtain();

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 이 탭에서 인트로를 처음 보는지(한 번 보면 기록) */
function firstVisit() {
  try {
    if (window.sessionStorage.getItem(SEEN_KEY)) return false;
    window.sessionStorage.setItem(SEEN_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

function removeCurtain() {
  window.clearTimeout(safety);
  window.clearTimeout(waiting);
  window.removeEventListener("popstate", onPop);
  document.getElementById(CURTAIN_ID)?.remove();
  delete document.documentElement.dataset.introLock;
}

export function hasCurtain() {
  return Boolean(document.getElementById(CURTAIN_ID));
}

/** 막을 펼친다. 돌려주는 값: 이동을 시작할 때까지 기다릴 시간(ms, 막이 거의 다 덮은 뒤) */
export function dropCurtain(from: DOMRect): number {
  removeCurtain();
  const reduced = reducedMotion();
  const intro = firstVisit();
  const el = document.createElement("div");
  el.id = CURTAIN_ID;
  el.className = "archive-curtain";
  el.setAttribute("aria-hidden", "true");
  let mark: HTMLElement | null = null;
  if (intro) {
    mark = document.createElement("div");
    mark.className = "archive-mark";
    const word = document.createElement("span");
    word.className = "archive-word";
    word.textContent = "HI-HIGH";
    const sub = document.createElement("span");
    sub.className = "archive-sub";
    sub.textContent = "ARCHIVE";
    const wait = document.createElement("span");
    wait.className = "archive-wait";
    wait.textContent = "불러오는 중";
    mark.append(word, sub, wait);
    el.append(mark);
  }
  document.body.appendChild(el);
  document.documentElement.dataset.introLock = "";

  if (reduced) {
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out", fill: "forwards" });
    mark?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 120, fill: "both" });
  } else {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const start = `inset(${from.top}px ${vw - from.right}px ${vh - from.bottom}px ${from.left}px round 999px)`;
    // 1) 누른 자리에서 부드럽게 퍼지며 덮는다(끝이 길게 감속)
    el.animate(
      [
        { clipPath: start, opacity: 0.6 },
        { clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 },
      ],
      { duration: EXPAND_MS, easing: "cubic-bezier(0.33, 0, 0.15, 1)", fill: "forwards" },
    );
    if (mark) {
      // 2) 워드마크가 살짝 커지며 또렷해지고, 글자 안으로 옅은 초록빛이 한 번 지나간다
      mark.animate(
        [
          { opacity: 0, transform: "scale(0.94)", filter: "blur(8px)" },
          { opacity: 1, transform: "scale(1)", filter: "blur(0px)" },
        ],
        { duration: LOGO_MS, delay: EXPAND_MS - 60, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "both" },
      );
      mark.querySelector(".archive-word")?.animate([{ backgroundPosition: "100% 0" }, { backgroundPosition: "0% 0" }], {
        duration: 520,
        delay: EXPAND_MS + 60,
        easing: "cubic-bezier(0.45, 0, 0.25, 1)",
        fill: "both",
      });
    }
  }
  minEnd = performance.now() + (intro ? (reduced ? 360 : EXPAND_MS + LOGO_MS) : reduced ? 160 : EXPAND_MS);
  // 느린 연결: 로고는 그대로, "불러오는 중"만 조용히
  waiting = window.setTimeout(() => el.classList.add("is-waiting"), intro ? 1600 : 1000);
  // 이동 실패 · 오류 · 취소에도 화면을 가리거나 스크롤을 잠근 채 남지 않게
  safety = window.setTimeout(removeCurtain, 8000);
  window.addEventListener("popstate", onPop);
  return reduced ? 0 : Math.round(EXPAND_MS * 0.7);
}

/** 막을 걷는다(시네마가 준비됐을 때 · 다른 주소로 갔을 때). 로고를 다 보여 준 뒤에 걷고, 걷기 시작하는 순간 onStart를 부른다. */
export function liftCurtain(onStart?: () => void) {
  const el = document.getElementById(CURTAIN_ID);
  if (!el || el.dataset.lifting) {
    if (!el) delete document.documentElement.dataset.introLock;
    onStart?.();
    return;
  }
  el.dataset.lifting = "1";
  window.clearTimeout(waiting);
  const reduced = reducedMotion();
  const go = () => {
    onStart?.();
    const mark = el.querySelector<HTMLElement>(".archive-mark");
    // 3) 로고는 조금 커지며 사라지고, 같은 순간 막이 걷히며 뒤의 포스터가 흘러 들어와 또렷해진다
    if (mark && !reduced) {
      mark.animate(
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0, transform: "scale(1.08)" },
        ],
        { duration: EXIT_MS - 50, easing: "cubic-bezier(0.4, 0, 0.6, 1)", fill: "forwards" },
      );
    }
    const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: reduced ? 220 : EXIT_MS,
      delay: reduced ? 0 : 60,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "forwards",
    });
    fade.onfinish = removeCurtain;
    fade.oncancel = removeCurtain;
  };
  window.setTimeout(go, Math.max(0, minEnd - performance.now()));
}

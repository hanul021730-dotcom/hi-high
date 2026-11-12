"use client";
// FN-C01 상단 메뉴 · FN-P06 공지 띠 (2026-11-06 리디자인: 상단 바 → 다이내믹 아일랜드형 캡슐).
// 메뉴: 활동 · 일정 ▾(로드맵 / 캘린더) · 임원진 · 모집 · 커뮤니티 ▾(FAQ / 한마디). 항목은 서버(layout)가 Config에서 읽어 넘긴다.
// - 데스크톱 맨 위: 전체 상단 바(로고 / 메뉴 5개 / 운영진 로그인 / 활동 신청). 일정 · 커뮤니티는 눌러서 작은 드롭다운.
// - 일정 거리 아래로 내리면 화면 위쪽 가운데 짧은 캡슐(손 로고 / 지금 구간 · 페이지 이름 / 메뉴 버튼)로 모이고,
//   위로 조금(약 16px)만 올려도 페이지 중간에서 전체 바로 돌아오고 다시 내리면(약 50px) 캡슐로. 맨 위에서는 항상 전체 바.
// - 캡슐 메뉴 버튼: 캡슐이 아래로 늘어나 전체 메뉴(하위 항목은 아코디언) · 활동 신청 · 운영진 로그인 · 공지를 보여 준다.
// - 모바일: 처음부터 캡슐. 메뉴가 열려 있거나 안에 키보드 포커스가 있으면 스크롤에 따른 변형을 멈춘다.
// 상단 바 자리는 높이가 고정된 빈 자리(.gnav)가 지켜 본문이 튀지 않는다. 홈에서는 첫 화면 로고(HeroLogo)가 붙은 뒤 나타난다.
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { dropCurtain, liftCurtain, NAV_POP_KEY } from "@/lib/cinema-curtain";

export type NavLeaf = { label: string; href: string };
export type NavLink = NavLeaf | { label: string; children: NavLeaf[] };
export type NavNotice = { text: string; url?: string };

const CAPSULE_BAR = 52; // 캡슐 한 줄 높이(px)
const RESTORE_AFTER = 16; // 위로 이만큼(px) 쌓이면 전체 바로
const SHRINK_AFTER = 50; // 아래로 이만큼(px) 쌓이면 캡슐로
const MOBILE_QUERY = "(max-width: 760px)";
const PAGE_NAMES: [string, string][] = [
  ["/activities", "활동"],
  ["/schedule/roadmap", "로드맵"],
  ["/schedule", "캘린더"],
  ["/executives", "임원진"],
  ["/recruit", "모집"],
  ["/faq", "FAQ"],
  ["/notices", "공지사항"],
  ["/voice", "한마디"],
  ["/finance", "회비 내역"],
  ["/apply", "활동 신청"],
  ["/privacy", "개인정보 처리방침"],
];
const CHAPTER_NAMES: Record<string, string> = { About: "소개", Teams: "부서 소개", Moments: "후기", Join: "소식 받기" };

const noSubscribe = () => () => {};
const subscribeMobile = (onChange: () => void) => {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const isGroup = (item: NavLink): item is { label: string; children: NavLeaf[] } => "children" in item;
const pathOf = (href: string) => href.split("#")[0] ?? href;

function Chevron() {
  return <i className="gnav-chev" aria-hidden />;
}

export function TopNavigation({ links, applyUrl, notice }: { links: NavLink[]; applyUrl: string; notice?: NavNotice }) {
  const pathname = usePathname();
  const router = useRouter();
  const header = useRef<HTMLElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);

  // 서버에서 미리 그린 메뉴는 주소를 "/"로 모를 때가 있어 마운트 뒤 실제 주소로 한 번 더 맞춘다
  const clientPath = useSyncExternalStore(noSubscribe, () => window.location.pathname, () => null);
  const isLanding = (clientPath ?? pathname) === "/";
  const mobile = useSyncExternalStore(subscribeMobile, () => window.matchMedia(MOBILE_QUERY).matches, () => false);

  const [compact, setCompact] = useState(false);
  const [dropdown, setDropdown] = useState<number | null>(null); // 전체 바의 열린 드롭다운
  const [panelOpen, setPanelOpen] = useState(false); // 캡슐 펼침
  const [accordion, setAccordion] = useState<number | null>(null); // 캡슐 안 열린 하위 메뉴
  const [chapter, setChapter] = useState<string | null>(null);
  const capsule = mobile || compact;

  const onPage = (href: string) => pathname === pathOf(href) || (pathOf(href) !== "/" && pathname.startsWith(`${pathOf(href)}/`));
  // 같은 페이지 안 구간(#roadmap · #calendar)은 어느 쪽인지 알 수 없어 하위 항목에는 현재 표시를 하지 않고 묶음에만 한다
  const active = (href: string) => !href.includes("#") && onPage(href);
  // 하위 항목(로드맵 /schedule/roadmap · 캘린더 /schedule)은 주소가 정확히 같을 때만 현재 표시
  const childActive = (href: string) => !href.includes("#") && pathname === pathOf(href);
  const groupActive = (item: NavLink) => (isGroup(item) ? item.children.some((c) => onPage(c.href)) : onPage(item.href));
  const pageName = PAGE_NAMES.find(([p]) => pathname === p || pathname.startsWith(`${p}/`))?.[1];
  const label = isLanding ? (chapter ?? "HI-HIGH") : (pageName ?? "HI-HIGH");

  const closeAll = useCallback(() => {
    setDropdown(null);
    setPanelOpen(false);
    setAccordion(null);
  }, []);

  /* ── 스크롤(데스크톱): 내리면 캡슐, 올리면 페이지 중간에서도 전체 바 ──
     실제 스크롤로 같은 방향에 쌓인 거리로만 판단한다(위로 약 16px · 아래로 약 50px, 방향이 바뀌면 다시 0부터).
     클릭 · 포커스 · 드롭다운 열림 · 레이아웃 변화는 판단에 넣지 않는다:
     - 판단 기록(직전 위치 · 방향 · 쌓인 거리)은 ref에 두고, 메뉴가 열리고 닫힐 때마다 지금 위치에서 0부터 다시 잰다.
     - 이 효과는 메뉴 열림이 바뀌어도 다시 시작하지 않는다(예전에는 다시 시작하며 "처음 연 페이지"로 보고 캡슐로 바꿨다).
     맨 위 구역에서는 항상 전체 바. */
  const menuBusy = dropdown !== null || panelOpen;
  const busyRef = useRef(menuBusy);
  const scrollTrack = useRef({ lastY: 0, dir: 0, travel: 0 });
  const restartTracking = () => {
    scrollTrack.current = { lastY: window.scrollY, dir: 0, travel: 0 };
  };
  useEffect(() => {
    busyRef.current = menuBusy;
    // 열 때 · 닫을 때 모두 지금 위치에서 새로 잰다(닫자마자 예전 스크롤 값으로 줄어들지 않게)
    restartTracking();
  }, [menuBusy]);
  useEffect(() => {
    if (mobile) return;
    let frame = 0;
    const topZone = () => (isLanding ? window.innerHeight * 1.1 : 80); // 홈은 첫 화면(로고가 메뉴 자리로 들어가는 구간)까지
    const set = (next: boolean) => {
      setCompact((now) => {
        if (now !== next) restartTracking(); // 형태가 바뀌면 거리도 새로
        return next;
      });
    };
    // 이 페이지를 처음 그릴 때 한 번만: 맨 위 구역 아래(새로고침 · 앞뒤 이동으로 중간에서 열림)면 캡슐로 시작
    restartTracking();
    const startFrame = requestAnimationFrame(() => set(window.scrollY > topZone()));
    const update = () => {
      frame = 0;
      const t = scrollTrack.current;
      const y = window.scrollY;
      const delta = y - t.lastY;
      t.lastY = y;
      if (y <= topZone()) {
        t.dir = 0;
        t.travel = 0;
        set(false);
        return;
      }
      // 메뉴가 열려 있거나 안에 키보드 포커스가 있으면 형태를 잠근다(쌓인 거리도 버림)
      const focused = document.activeElement;
      if (busyRef.current || (focused && header.current?.contains(focused) && focused.matches(":focus-visible"))) {
        t.dir = 0;
        t.travel = 0;
        return;
      }
      if (delta === 0) return;
      const now = delta > 0 ? 1 : -1;
      if (now !== t.dir) {
        t.dir = now;
        t.travel = 0;
      }
      t.travel += Math.abs(delta);
      if (t.dir > 0 && t.travel >= SHRINK_AFTER) set(true);
      else if (t.dir < 0 && t.travel >= RESTORE_AFTER) set(false);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(startFrame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [mobile, isLanding]);

  /* ── 홈: 지금 보고 있는 구간 이름 ── */
  useEffect(() => {
    if (!isLanding) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const mid = window.innerHeight * 0.5;
      let name: string | null = null;
      document.querySelectorAll<HTMLElement>("[data-chapter]").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) name = CHAPTER_NAMES[el.dataset.chapter ?? ""] ?? el.dataset.chapter ?? null;
      });
      setChapter(name);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", request, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
    };
  }, [isLanding]);

  /* ── 캡슐 펼침 높이: 안 내용 높이만큼(화면을 넘으면 안에서 스크롤) ── */
  useLayoutEffect(() => {
    const el = shell.current;
    const list = panel.current;
    if (!el || !list) return;
    const max = window.innerHeight - 28;
    el.style.setProperty("--open-h", `${Math.min(max, CAPSULE_BAR + list.scrollHeight)}px`);
  }, [panelOpen, accordion, notice, links]);

  /* ── 닫기: 주소가 바뀌면 · 바깥을 누르면 · Escape ── */
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    closeAll();
  }
  useEffect(() => {
    if (!menuBusy) return;
    const onDown = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) closeAll();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (dropdown !== null) triggers.current[dropdown]?.focus();
      else menuButton.current?.focus();
      closeAll();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuBusy, dropdown, closeAll]);
  // 캡슐에서 전체 바로 돌아가면 펼침은 닫는다
  if (!capsule && panelOpen) {
    setPanelOpen(false);
    setAccordion(null);
  }
  if (capsule && dropdown !== null) setDropdown(null);

  /* ── SCR-P03: 뒤로 · 앞으로 이동 시각(활동 시네마가 보던 자리를 되살릴지 판단) · 남은 진입 막 정리 ── */
  useEffect(() => {
    const onPop = () => {
      try {
        window.sessionStorage.setItem(NAV_POP_KEY, String(Date.now()));
      } catch {
        /* 복원만 안 될 뿐 */
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (pathname !== "/activities") liftCurtain();
  }, [pathname]);

  /** "활동"은 누른 자리에서 검은 막이 퍼진 뒤 시네마로 */
  const onLeafClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    closeAll();
    if (href !== "/activities" || pathname === "/activities" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const wait = dropCurtain(event.currentTarget.getBoundingClientRect());
    router.prefetch(href);
    window.setTimeout(() => router.push(href), wait);
  };

  const noticeNode =
    notice?.text &&
    (notice.url ? (
      <a href={notice.url} target="_blank" rel="noopener noreferrer">
        {notice.text}
      </a>
    ) : (
      <span>{notice.text}</span>
    ));

  return (
    <header
      ref={header}
      className={`gnav${isLanding ? " is-landing" : ""}${notice?.text ? " has-notice" : ""}`}
      data-state={capsule ? "capsule" : "full"}
      data-open={(capsule && panelOpen) || undefined}
    >
      <div ref={shell} className="gnav-shell">
        {/* 전체 상단 바 */}
        <div className="gnav-full" inert={capsule}>
          <Link className="gnav-brand" href="/" aria-label="하이하이 첫 화면">
            <span className="gnav-logo">
              <Image src="/images/hihigh-original-hand.png" alt="" width={50} height={50} priority />
            </span>
            <span className="gnav-wordmark">HI-HIGH</span>
          </Link>
          <nav className="gnav-menu" aria-label="주 메뉴">
            <ul>
              {links.map((item, i) =>
                isGroup(item) ? (
                  <li key={item.label} className="gnav-item">
                    <button
                      ref={(el) => {
                        triggers.current[i] = el;
                      }}
                      type="button"
                      className="gnav-link"
                      data-current={groupActive(item) || undefined}
                      aria-expanded={dropdown === i}
                      aria-controls={`gnav-dd-${i}`}
                      onClick={() => setDropdown(dropdown === i ? null : i)}
                    >
                      {item.label}
                      <Chevron />
                    </button>
                    <ul id={`gnav-dd-${i}`} className="gnav-dropdown" hidden={dropdown !== i}>
                      {item.children.map((c) => (
                        <li key={c.href}>
                          <Link href={c.href} aria-current={childActive(c.href) ? "page" : undefined} onClick={(event) => onLeafClick(event, c.href)}>
                            {c.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : (
                  <li key={item.href} className="gnav-item">
                    <Link
                      href={item.href}
                      className="gnav-link"
                      data-current={active(item.href) || undefined}
                      aria-current={active(item.href) ? "page" : undefined}
                      onClick={(event) => onLeafClick(event, item.href)}
                    >
                      {item.label}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </nav>
          <div className="gnav-actions">
            <Link className="gnav-login" href="/admin" aria-current={pathname.startsWith("/admin") ? "page" : undefined}>
              운영진 로그인
            </Link>
            <a className="gnav-apply" href={applyUrl} target="_blank" rel="noopener noreferrer">
              활동 신청
            </a>
          </div>
        </div>

        {/* 캡슐: 손 로고 / 지금 구간 · 페이지 이름 / 메뉴 버튼 */}
        <div className="gnav-cap" inert={!capsule}>
          <Link className="gnav-brand" href="/" aria-label="하이하이 첫 화면" onClick={closeAll}>
            <span className="gnav-logo">
              <Image src="/images/hihigh-original-hand.png" alt="" width={50} height={50} />
            </span>
          </Link>
          <span className="gnav-label">{label}</span>
          <button
            ref={menuButton}
            type="button"
            className="gnav-menu-btn"
            aria-label={panelOpen ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={panelOpen}
            aria-controls="gnav-panel"
            onClick={() => {
              setPanelOpen(!panelOpen);
              setAccordion(null);
            }}
          >
            <span />
            <span />
          </button>
        </div>

        {/* 캡슐 펼침: 전체 메뉴(하위는 아코디언) · 활동 신청 · 운영진 로그인 · 공지 */}
        <div ref={panel} id="gnav-panel" className="gnav-panel" inert={!(capsule && panelOpen)}>
          {noticeNode && <p className="gnav-panel-notice">{noticeNode}</p>}
          <ul className="gnav-rows" aria-label="주 메뉴">
            {links.map((item, i) =>
              isGroup(item) ? (
                <li key={item.label}>
                  <button
                    type="button"
                    className="gnav-row"
                    data-current={groupActive(item) || undefined}
                    aria-expanded={accordion === i}
                    aria-controls={`gnav-acc-${i}`}
                    onClick={() => setAccordion(accordion === i ? null : i)}
                  >
                    {item.label}
                    <Chevron />
                  </button>
                  <ul id={`gnav-acc-${i}`} className="gnav-sub" hidden={accordion !== i}>
                    {item.children.map((c) => (
                      <li key={c.href}>
                        <Link href={c.href} aria-current={childActive(c.href) ? "page" : undefined} onClick={(event) => onLeafClick(event, c.href)}>
                          {c.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ) : (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="gnav-row"
                    data-current={active(item.href) || undefined}
                    aria-current={active(item.href) ? "page" : undefined}
                    onClick={(event) => onLeafClick(event, item.href)}
                  >
                    {item.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
          <div className="gnav-panel-actions">
            <a className="gnav-apply" href={applyUrl} target="_blank" rel="noopener noreferrer" onClick={closeAll}>
              활동 신청
            </a>
            <Link className="gnav-login" href="/admin" onClick={closeAll}>
              운영진 로그인
            </Link>
          </div>
        </div>
      </div>
      {noticeNode && (
        <div className="gnav-notice" inert={capsule}>
          {noticeNode}
        </div>
      )}
    </header>
  );
}

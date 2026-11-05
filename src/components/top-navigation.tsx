"use client";
// FN-C01 상단 메뉴 · FN-P06 공지 띠 (2026-11-05 헤더: 로고 + 글자, 가운데 알약 메뉴, 오른쪽 테두리 버튼 + 채운 버튼). 메뉴 항목 · 신청 주소 · 공지는 서버(layout)가 Config에서 읽어 넘긴다.

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { dropCurtain, liftCurtain, NAV_POP_KEY } from "@/lib/cinema-curtain";

const noSubscribe = () => () => {};

export type NavLink = { label: string; href: string };
export type NavNotice = { text: string; url?: string };

export function TopNavigation({ links, applyUrl, notice }: { links: NavLink[]; applyUrl: string; notice?: NavNotice }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // 서버에서 미리 그린 메뉴는 주소를 "/"로 모를 때가 있고, 하이드레이션은 class를 고쳐 주지 않으므로 마운트 뒤 실제 주소로 한 번 더 맞춘다
  const clientPath = useSyncExternalStore(noSubscribe, () => window.location.pathname, () => null);
  const isLanding = (clientPath ?? pathname) === "/";

  useEffect(() => {
    if (!isLanding) return;
    const updateScroll = () => setScrolled(window.scrollY > 80);
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, [isLanding]);

  // SCR-P03: 뒤로 · 앞으로 이동 시각을 적어 둔다(활동 시네마가 보던 자리를 되살릴지 판단)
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

  // 활동 진입 막이 남아 있는데 다른 주소로 갔으면(취소 · 오류) 바로 걷는다
  useEffect(() => {
    if (pathname !== "/activities") liftCurtain();
  }, [pathname]);

  return (
    <header className={`topbar${isLanding ? " is-landing" : ""}${scrolled && isLanding ? " is-scrolled" : ""}`}>
      <div className="topbar-inner">
        <Link className="topbar-brand" href="/" onClick={() => setOpen(false)} aria-label="하이하이 첫 화면">
          <span className="topbar-logo">
            <Image src="/images/hihigh-original-hand.png" alt="" width={50} height={50} priority />
          </span>
          <span className="topbar-wordmark">HI-HIGH</span>
        </Link>
        <nav id="topbar-menu" className={`topbar-nav${open ? " is-open" : ""}`} aria-label="주 메뉴">
          {links.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={active ? "is-active" : ""}
                onClick={(event) => {
                  setOpen(false);
                  // SCR-P03: "활동"을 누르면 그 자리에서 검은 막이 화면 전체로 퍼진 뒤 시네마로 넘어간다
                  if (item.href !== "/activities" || pathname === "/activities" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  const wait = dropCurtain(event.currentTarget.getBoundingClientRect());
                  router.prefetch(item.href);
                  window.setTimeout(() => router.push(item.href), wait * 0.6);
                }}
              >
                {item.label}
              </Link>
            );
          })}
          <a className="topbar-mobile-apply" href={applyUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            활동 신청
          </a>
        </nav>
        <a className="topbar-apply" href={applyUrl} target="_blank" rel="noopener noreferrer">
          활동 신청
        </a>
        <Link className="topbar-admin" href="/admin" aria-current={pathname.startsWith("/admin") ? "page" : undefined} onClick={() => setOpen(false)}>
          운영진 로그인
        </Link>
        <button className="topbar-toggle" type="button" aria-label={open ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={open} aria-controls="topbar-menu" onClick={() => setOpen(!open)}>
          <span />
          <span />
          <span />
        </button>
      </div>
      {notice?.text && (
        <div className="site-notice">
          {notice.url ? (
            <a href={notice.url} target="_blank" rel="noopener noreferrer">
              {notice.text}
            </a>
          ) : (
            <span>{notice.text}</span>
          )}
        </div>
      )}
    </header>
  );
}

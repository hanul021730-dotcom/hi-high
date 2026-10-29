"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type IconName = "home" | "about" | "dashboard" | "activities" | "calendar" | "apply" | "admin";

const menu: { label: string; href: string; icon: IconName; tone: string; detail: string }[] = [
  { label: "홈", href: "/", icon: "home", tone: "home", detail: "하이하이의 오늘" },
  { label: "동아리 소개", href: "/about", icon: "about", tone: "about", detail: "우리가 하는 일" },
  { label: "대시보드", href: "/dashboard", icon: "dashboard", tone: "dashboard", detail: "함께 쌓은 기록" },
  { label: "활동", href: "/activities", icon: "activities", tone: "activities", detail: "봉사 이야기" },
  { label: "일정", href: "/calendar", icon: "calendar", tone: "calendar", detail: "다가오는 순간" },
  { label: "활동 신청", href: "/apply", icon: "apply", tone: "apply", detail: "함께 참여하기" },
];

function MenuIcon({ name }: { name: IconName }) {
  const shared = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  switch (name) {
    case "home": return <svg {...shared}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10Z"/><path d="M9 21v-7h6v7"/></svg>;
    case "about": return <svg {...shared}><circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2M19 5l1 1m-1 5 1-1"/></svg>;
    case "dashboard": return <svg {...shared}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>;
    case "activities": return <svg {...shared}><path d="M3 12.5 12 5l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-7.5Z"/><path d="M8 13h8M8 17h5M7 7V4h4"/></svg>;
    case "calendar": return <svg {...shared}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h2m3 0h2"/></svg>;
    case "apply": return <svg {...shared}><path d="M12 21s-8-4.5-8-10.5a4.5 4.5 0 0 1 8-2.8 4.5 4.5 0 0 1 8 2.8C20 16.5 12 21 12 21Z"/><path d="M9 13h6m-3-3v6"/></svg>;
    case "admin": return <svg {...shared}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="M9 12h6m-3-3v6"/></svg>;
  }
}

export function SiteNavigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return <>
    <header className="mobile-site-header">
      <Link className="mobile-brand" href="/" onClick={() => setOpen(false)} aria-label="하이하이 홈"><Image src="/images/hihigh-hand-logo.png" alt="" width={35} height={35}/><span>HI-HIGH</span></Link>
      <button className="mobile-menu-button" type="button" aria-label={open ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={open} aria-controls="site-sidebar" onClick={() => setOpen(!open)}><span/><span/><span/></button>
    </header>
    {open && <button type="button" className="sidebar-scrim" aria-label="메뉴 닫기" onClick={() => setOpen(false)}/>}
    <aside id="site-sidebar" className={`site-sidebar${open ? " is-open" : ""}`}>
      <div className="sidebar-top">
        <Link className="sidebar-brand" href="/" onClick={() => setOpen(false)} aria-label="하이하이 홈"><span className="sidebar-brand-icon"><Image src="/images/hihigh-hand-logo.png" alt="" width={48} height={48}/></span><span><strong>HI-HIGH</strong><small>함께하는 봉사 동아리</small></span></Link>
        <p className="sidebar-section-label">EXPLORE <span>하이하이 둘러보기</span></p>
        <nav className="side-nav" aria-label="주 메뉴">{menu.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return <Link key={item.href} href={item.href} className={`side-nav-link${active ? " is-active" : ""}`} data-tone={item.tone} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}><span className="side-nav-icon"><MenuIcon name={item.icon}/></span><span className="side-nav-copy"><strong>{item.label}</strong><small>{item.detail}</small></span><span className="side-nav-arrow" aria-hidden>↗</span></Link>;
        })}</nav>
      </div>
      <div className="sidebar-bottom">
        <div className="sidebar-note"><Image src="/images/hihigh-hand-logo.png" width={38} height={38} alt=""/><p>좋은 마음이 모이면<br/><strong>더 큰 변화가 돼요.</strong></p></div>
        <Link className="sidebar-admin" href="/admin" onClick={() => setOpen(false)}><MenuIcon name="admin"/> 운영진 공간 <span aria-hidden>↗</span></Link>
      </div>
    </aside>
  </>;
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { label: "대시보드", href: "/dashboard" },
  { label: "임원진", href: "/executives" },
  { label: "활동", href: "/activities" },
  { label: "일정", href: "/calendar" },
  { label: "FAQ", href: "/faq" },
];

export function TopNavigation({ applicationUrl, financeOn, notice }: { applicationUrl: string; financeOn: boolean; notice?: { text: string; url: string } }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isLanding = pathname === "/";

  useEffect(() => {
    if (!isLanding) return;
    const updateScroll = () => setScrolled(window.scrollY > 80);
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, [isLanding]);

  const menu = financeOn ? [...links.slice(0, 4), { label: "회비 내역", href: "/finance" }, ...links.slice(4)] : links;
  return <header className={`topbar${isLanding ? " is-landing" : ""}${scrolled && isLanding ? " is-scrolled" : ""}`}>
    <div className="topbar-inner">
      <Link className="topbar-brand" href="/" onClick={() => setOpen(false)} aria-label="하이하이 첫 화면">
        <span className="topbar-logo"><Image src="/images/hihigh-original-hand.png" alt="" width={50} height={50} priority /></span>
        <span className="topbar-brand-text"><strong>HI-HIGH</strong><small>함께하는 봉사 동아리</small></span>
      </Link>
      <nav id="topbar-menu" className={`topbar-nav${open ? " is-open" : ""}`} aria-label="주 메뉴">
        {menu.map((item) => {
          const active = pathname.startsWith(item.href);
          return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={active ? "is-active" : ""} onClick={() => setOpen(false)}>{item.label}</Link>;
        })}
        <a className="topbar-mobile-apply" href={applicationUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>활동 신청</a>
      </nav>
      <a className="topbar-apply" href={applicationUrl} target="_blank" rel="noopener noreferrer">활동 신청</a>
      <Link className="topbar-admin" href="/admin" aria-current={pathname.startsWith("/admin") ? "page" : undefined} onClick={() => setOpen(false)}>운영진 로그인</Link>
      <button className="topbar-toggle" type="button" aria-label={open ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={open} aria-controls="topbar-menu" onClick={() => setOpen(!open)}>
        <span/><span/><span/>
      </button>
    </div>
    {notice?.text && <div className="site-notice">{notice.url ? <a href={notice.url} target="_blank" rel="noopener noreferrer">{notice.text}</a> : <span>{notice.text}</span>}</div>}
  </header>;
}

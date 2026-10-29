"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const links = [
  { label: "대시보드", href: "/dashboard" },
  { label: "동아리 소개", href: "/about" },
  { label: "활동", href: "/activities" },
  { label: "일정", href: "/calendar" },
];

export function TopNavigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return <header className="topbar">
    <div className="topbar-inner">
      <Link className="topbar-brand" href="/dashboard" onClick={() => setOpen(false)} aria-label="하이하이 대시보드">
        <span className="topbar-logo"><Image src="/images/hihigh-hand-logo.png" alt="" width={44} height={44} priority /></span>
        <span className="topbar-brand-text"><strong>HI-HIGH</strong><small>함께하는 봉사 동아리</small></span>
      </Link>
      <nav id="topbar-menu" className={`topbar-nav${open ? " is-open" : ""}`} aria-label="주 메뉴">
        {links.map((item) => {
          const active = pathname.startsWith(item.href);
          return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={active ? "is-active" : ""} onClick={() => setOpen(false)}>{item.label}</Link>;
        })}
        <Link className={`topbar-mobile-apply${pathname.startsWith("/apply") ? " is-active" : ""}`} href="/apply" aria-current={pathname.startsWith("/apply") ? "page" : undefined} onClick={() => setOpen(false)}>활동 신청 <span aria-hidden>↗</span></Link>
      </nav>
      <Link className={`topbar-apply${pathname.startsWith("/apply") ? " is-active" : ""}`} href="/apply" aria-current={pathname.startsWith("/apply") ? "page" : undefined}>활동 신청 <span aria-hidden>↗</span></Link>
      <button className="topbar-toggle" type="button" aria-label={open ? "메뉴 닫기" : "메뉴 열기"} aria-expanded={open} aria-controls="topbar-menu" onClick={() => setOpen(!open)}>
        <span/><span/><span/>
      </button>
    </div>
  </header>;
}

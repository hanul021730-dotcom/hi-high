import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import "./globals.css";
import "./brand.css";

export const metadata: Metadata = {
  title: { default: "하이하이 | 함께하는 봉사 동아리", template: "%s | 하이하이" },
  description: "서로의 하루에 좋은 일을 더하는 봉사 동아리 하이하이",
  metadataBase: new URL("https://hihigh.kr"),
};

const links = [
  ["소개", "/about"], ["대시보드", "/dashboard"], ["활동", "/activities"],
  ["일정", "/calendar"], ["활동 신청", "/apply"],
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <header className="site-header">
          <div className="header-inner">
            <Link className="brand" href="/" aria-label="하이하이 홈"><Image src="/images/hihigh-hand-logo.png" alt="" width={38} height={38} className="brand-image"/><span>HI-HIGH</span></Link>
            <nav aria-label="주 메뉴">{links.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</nav>
            <Link className="header-cta" href="/apply">함께하기 <span aria-hidden>↗</span></Link>
          </div>
        </header>
        {children}
        <footer className="site-footer"><div className="container footer-inner"><div><strong><Image src="/images/hihigh-hand-logo.png" alt="" width={34} height={34}/> HI-HIGH</strong><p>작은 실천이 모여 큰 변화를 만듭니다.</p></div><div><span>© {new Date().getFullYear()} 하이하이</span><Link href="/admin">운영진</Link></div></div></footer>
      </body>
    </html>
  );
}

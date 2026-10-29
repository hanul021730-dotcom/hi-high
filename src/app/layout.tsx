import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { TopNavigation } from "@/components/top-navigation";
import "./globals.css";
import "./brand.css";
import "./site-refresh.css";
import "./landing.css";

export const metadata: Metadata = {
  title: { default: "하이하이 | 함께하는 봉사 동아리", template: "%s | 하이하이" },
  description: "서로의 하루에 좋은 일을 더하는 봉사 동아리 하이하이",
  metadataBase: new URL("https://hihigh.kr"),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <div className="site-shell">
          <TopNavigation />
          <div className="site-main">
            {children}
            <footer className="site-footer">
              <div className="container footer-inner">
                <div className="footer-brand"><strong><Image src="/images/hihigh-hand-logo.png" alt="" width={34} height={34}/> HI-HIGH</strong><p>작은 실천이 모여 큰 변화를 만듭니다.</p></div>
                <div className="footer-right">
                  <div className="footer-contact">
                    <div><span>CONTACT</span><a href="mailto:hihigh0909@naver.com">hihigh0909@naver.com <span aria-hidden>↗</span></a></div>
                    <div><span>INSTAGRAM</span><a href="https://www.instagram.com/hihigh__official/" target="_blank" rel="noopener noreferrer">@hihigh__official <span aria-hidden>↗</span></a></div>
                  </div>
                  <div className="footer-meta"><span>© {new Date().getFullYear()} 하이하이</span><Link href="/admin">운영진</Link></div>
                </div>
              </div>
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}

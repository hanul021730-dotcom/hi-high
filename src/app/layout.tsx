import type { Metadata } from "next";
import Image from "next/image";
import { TopNavigation } from "@/components/top-navigation";
import { getSiteData } from "@/lib/db";
import { APPLICATION_URL } from "@/lib/links";
import "./globals.css";
import "./brand.css";
import "./site-refresh.css";
import "./landing.css";
import "./pastel.css";
import "./planning-redesign.css";

export const metadata: Metadata = {
  title: { default: "하이하이 | 함께하는 봉사 동아리", template: "%s | 하이하이" },
  description: "서로의 하루에 좋은 일을 더하는 봉사 동아리 하이하이",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://hihigh.vercel.app"),
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const data = await getSiteData();
  const applicationUrl = data.applicationUrl || APPLICATION_URL;
  return (
    <html lang="ko">
      <body>
        <div className="site-shell">
          <TopNavigation applicationUrl={applicationUrl} financeOn={data.financeOn} notice={data.noticeOn ? { text: data.noticeText, url: data.noticeUrl } : undefined} />
          <div className="site-main">
            {children}
            <footer className="site-footer">
              <div className="container footer-inner">
                <div className="footer-brand"><strong><Image src="/images/hihigh-original-hand.png" alt="" width={52} height={52}/> HI-HIGH</strong><p>작은 실천이 모여 큰 변화를 만듭니다.</p></div>
                <div className="footer-right">
                  <div className="footer-contact">
                    <div><span>CONTACT</span><span className="footer-email">{data.contactEmail}</span></div>
                    <div><span>INSTAGRAM</span><a href={data.instagramUrl || "https://www.instagram.com/hihigh__official/"} target="_blank" rel="noopener noreferrer">@hihigh__official <span aria-hidden>↗</span></a></div>
                  </div>
                </div>
              </div>
              <p className="footer-copyright">© 2026 Hi-High. All rights reserved.</p>
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}

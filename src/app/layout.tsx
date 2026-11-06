// 루트 레이아웃 (FN-C01): 상단 메뉴 · 공지 띠 · 푸터. 디자인은 codex/planning-redesign 작업본, 데이터는 Config 탭.
import { SmoothWheel } from "@/components/smooth-wheel";
import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { SeedBanner } from "@/components/common";
import { TopNavigation, type NavLink } from "@/components/top-navigation";
import { isSheetsConfigured, publicEnv } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import "./globals.css";
import "./brand.css";
import "./site-refresh.css";
import "./landing.css";
import "./pastel.css";
import "./planning-redesign.css";
import "./header.css";

// 밝은 화면만 쓴다고 알린다: 삼성 인터넷 · 크롬의 "강제 어둡게"가 바탕만 어둡게 바꿔
// 그라데이션 글자(첫 화면 HI-HIGH)가 어두운 바탕에 묻혀 안 보이던 문제(2026-11-06).
export const viewport: Viewport = { colorScheme: "only light" };

export const metadata: Metadata = {
  title: { default: "하이하이 | 함께하는 봉사 동아리", template: "%s | 하이하이" },
  description: "서로의 하루에 좋은 일을 더하는 봉사 동아리 하이하이",
  metadataBase: new URL(publicEnv.siteUrl),
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const config = await getSiteConfig();
  // 상단 메뉴(2026-11-06): 활동 · 일정 ▾ · 임원진 · 모집 · 커뮤니티 ▾. 회비 내역은 메뉴에서 빼고 주소만 남긴다.
  const links: NavLink[] = [
    { label: "활동", href: "/activities" },
    {
      label: "일정",
      children: [
        { label: "로드맵", href: "/schedule/roadmap" },
        { label: "캘린더", href: "/schedule" },
      ],
    },
    { label: "임원진", href: "/executives" },
    { label: "모집", href: "/recruit" }, // 마감 중에도 다음 일정 · 알림 신청을 볼 수 있게 항상 표시
    // 커뮤니티 = 공지사항(notices_on일 때만) · 한마디(voice_on일 때만) · FAQ (BL-47)
    { label: "커뮤니티", children: [...(config.notices_on ? [{ label: "공지사항", href: "/notices" }] : []), ...(config.voice_on ? [{ label: "한마디", href: "/voice" }] : []), { label: "FAQ", href: "/faq" }] },
  ];
  const notice = config.notice_on && config.notice_text ? { text: config.notice_text, url: config.notice_url } : undefined;

  return (
    <html lang="ko">
      <head>
        {/* 웹 글꼴: 첫 화면 HI-HIGH(Fredoka) · 부서 소개 선택 부서명(Playfair Display 이탤릭) · 부서 카드(Pretendard).
            globals.css의 @import는 빌드에서 묶이며 빠지므로 여기서 직접 불러온다. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- 앱 라우터 루트 레이아웃이라 모든 페이지에 한 번 적용된다 */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Playfair+Display:ital,wght@1,500;1,600&display=swap" />
      </head>
      <body>
        <div className="site-shell">
          <SmoothWheel />
          <SeedBanner show={!isSheetsConfigured()} />
          <TopNavigation links={links} applyUrl={config.apply_url} notice={notice} />
          <div className="site-main">
            {children}
            <footer className="site-footer">
              <div className="container footer-inner">
                <div className="footer-brand">
                  <strong>
                    <Image src="/images/hihigh-original-hand.png" alt="" width={52} height={52} /> {config.club_name}
                  </strong>
                  <p>작은 실천이 모여 큰 변화를 만듭니다.</p>
                </div>
                <div className="footer-right">
                  <div className="footer-contact">
                    {config.cafe_url ? (
                      <div>
                        <span>CONTACT</span>
                        <a href={config.cafe_url} target="_blank" rel="noopener noreferrer">
                          하이하이 카페 <span aria-hidden>↗</span>
                        </a>
                      </div>
                    ) : (
                      config.contact_email && (
                        <div>
                          <span>CONTACT</span>
                          <a className="footer-email" href={`mailto:${config.contact_email}`}>
                            {config.contact_email}
                          </a>
                        </div>
                      )
                    )}
                    {config.instagram_url && (
                      <div>
                        <span>INSTAGRAM</span>
                        <a href={config.instagram_url} target="_blank" rel="noopener noreferrer">
                          {instagramHandle(config.instagram_url)} <span aria-hidden>↗</span>
                        </a>
                      </div>
                    )}
                    <div>
                      <span>PRIVACY</span>
                      <Link href="/privacy">개인정보 · 사진 안내</Link>
                    </div>
                  </div>
                </div>
              </div>
              <p className="footer-copyright">
                © {todayKST().slice(0, 4)} {config.club_name}. All rights reserved.
              </p>
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}

function instagramHandle(url: string): string {
  const m = /instagram\.com\/([A-Za-z0-9_.]+)/.exec(url);
  return m?.[1] ? `@${m[1]}` : "Instagram";
}

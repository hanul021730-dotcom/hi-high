import "server-only";
// FN-C01a 앱 아이콘 · 웹앱(BL-59): 브라우저 탭 파비콘 · 홈 화면 아이콘 · 웹앱 아이콘을 한 그림으로 만든다.
// 그림: 흰 바탕 + 가운데 손 로고(public/images/hihigh-original-hand.png, 상단 메뉴 · 푸터와 같은 로고).
// 2026-11-16 승연: 연두 그라데이션 바탕 → 흰 바탕.
// 빌드 때 한 번 그려 정적 파일이 된다(next/og ImageResponse — Next에 들어 있어 새 패키지 없음).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** 아이콘 색: 그림 파일 · manifest라 CSS 변수를 못 써서 값을 그대로 적는다(pastel.css 토큰을 바꾸면 여기도 같이). */
export const ICON_COLORS = {
  /** 아이콘 바탕(흰색) */
  white: "#ffffff",
  /** --paper (웹앱이 열릴 때 잠깐 보이는 바탕) */
  paper: "#fafbf7",
  /** --cap-bg (상단 캡슐 메뉴 바탕, 웹앱 상태 표시줄 색) */
  capBg: "#e8eedf",
  /** --brand-soft (공유 미리보기 바탕 그라데이션 끝, BL-81) */
  soft: "#e8f2d6",
  /** --deep (공유 미리보기 HI-HIGH 글자, BL-81) */
  deep: "#326a48",
} as const;

const LOGO = { width: 1293, height: 1216 };

let logo: Promise<string> | undefined;
function logoDataUrl() {
  logo ??= readFile(join(process.cwd(), "public/images/hihigh-original-hand.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`);
  return logo;
}

/**
 * 정사각형 아이콘 한 장.
 * - logo: 바탕 대비 손 로고 폭 비율. 홈 화면 · 웹앱 아이콘은 안드로이드가 둥글게 잘라도(가운데 80% 안전 영역) 손이 안 잘리게 0.7(로고 파일에 여백이 있어 실제 손은 약 절반).
 * - rounded: 브라우저 탭 파비콘처럼 작게 보이는 곳은 모서리를 둥글게(바깥은 투명). 홈 화면 아이콘은 기기가 알아서 둥글게 하므로 꽉 채운다.
 */
export async function renderAppIcon(size: number, { logo: ratio = 0.7, rounded = false }: { logo?: number; rounded?: boolean } = {}) {
  const src = await logoDataUrl();
  const w = Math.round(size * ratio);
  const h = Math.round((w * LOGO.height) / LOGO.width);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: rounded ? Math.round(size * 0.22) : 0,
          background: ICON_COLORS.white,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse 안에서는 next/image를 쓸 수 없다 */}
        <img src={src} alt="" width={w} height={h} style={{ marginTop: Math.round(size * 0.02) }} />
      </div>
    ),
    { width: size, height: size },
  );
}

/** 공유 미리보기(OG)의 HI-HIGH 글꼴 Fredoka. 빌드 때 구글 글꼴에서 필요한 글자만 받는다. 못 받으면 기본 글꼴로 그린다(빌드는 계속). */
async function loadFredoka(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Fredoka:wght@600&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch (error) {
    console.warn("og font load failed", error);
    return null;
  }
}

/**
 * 카카오톡 · SNS 공유 미리보기 한 장(1200×630, BL-81). 연두 바탕 + 손 로고 + HI-HIGH.
 * 한글 문구는 넣지 않는다: 카톡 카드가 제목 · 설명(layout.tsx metadata)을 글자로 따로 보여 주고, 그림 안 한글은 글꼴 파일이 없으면 깨진다.
 * 카톡은 가운데를 잘라 보여 줄 때가 있어 내용은 가운데에 모은다.
 */
export async function renderOgImage(size: { width: number; height: number }) {
  const word = "HI-HIGH";
  const [src, fredoka] = await Promise.all([logoDataUrl(), loadFredoka(word)]);
  const logoW = 200;
  const logoH = Math.round((logoW * LOGO.height) / LOGO.width);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
          background: `linear-gradient(135deg, ${ICON_COLORS.paper} 0%, ${ICON_COLORS.soft} 100%)`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse 안에서는 next/image를 쓸 수 없다 */}
        <img src={src} alt="" width={logoW} height={logoH} />
        <div style={{ display: "flex", ...(fredoka ? { fontFamily: "Fredoka" } : {}), fontSize: 150, fontWeight: 600, letterSpacing: -3, color: ICON_COLORS.deep }}>{word}</div>
      </div>
    ),
    fredoka ? { ...size, fonts: [{ name: "Fredoka", data: fredoka, style: "normal", weight: 600 }] } : size,
  );
}

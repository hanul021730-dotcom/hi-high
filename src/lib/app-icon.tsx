import "server-only";
// FN-C01a 앱 아이콘 · 웹앱(BL-59): 브라우저 탭 파비콘 · 홈 화면 아이콘 · 웹앱 아이콘을 한 그림으로 만든다.
// 그림: 연두 그라데이션 바탕 + 가운데 손 로고(public/images/hihigh-original-hand.png, 상단 메뉴 · 푸터와 같은 로고).
// 빌드 때 한 번 그려 정적 파일이 된다(next/og ImageResponse — Next에 들어 있어 새 패키지 없음).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** 아이콘 색: 그림 파일이라 CSS 변수를 못 써서 pastel.css 토큰 값을 그대로 옮긴다(토큰을 바꾸면 여기도 같이). */
export const ICON_COLORS = {
  /** --lime */
  lime: "#d5eda6",
  /** --pistachio */
  pistachio: "#dce8c5",
  /** --mint */
  mint: "#e4f1e4",
  /** --paper */
  paper: "#fafbf7",
  /** --cap-bg (상단 캡슐 메뉴 바탕) */
  capBg: "#e8eedf",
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
  const { lime, pistachio, mint } = ICON_COLORS;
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
          background: `linear-gradient(145deg, ${mint} 0%, ${pistachio} 30%, ${lime} 75%)`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse 안에서는 next/image를 쓸 수 없다 */}
        <img src={src} alt="" width={w} height={h} style={{ marginTop: Math.round(size * 0.02) }} />
      </div>
    ),
    { width: size, height: size },
  );
}

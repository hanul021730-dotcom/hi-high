// FN-C01 공통 푸터 (2026-11-11 정리): 연한 초록 바탕 · 손 로고 · 한 줄 소개
// → 연락처 세 칸(NAVER CAFE 아이콘 · INSTAGRAM 아이콘 · CONTACT 이메일 글자) → 하단 보조 링크(개인정보 · 사진 안내) → 저작권(가운데).
// 아이콘은 짙은 초록 단색 선 그림(같은 크기 · 같은 선 굵기), 누르는 영역 44×44px 이상. 이메일은 링크 없이 복사할 수 있는 글자.
// 휴대폰(2026-11-11): 큰 로고 · 슬로건은 빼고 두 단 — ① 왼쪽 CONTACT + 이메일 두 줄, 오른쪽 카페 · 인스타 아이콘 두 개(이메일 묶음과 세로 가운데)
//   ② 얇은 선 아래 개인정보 · 사진 안내 + 저작권. 아이콘 라벨은 휴대폰에서 숨기고 접근성 이름(aria-label)만 남긴다.
import Image from "next/image";
import Link from "next/link";
import styles from "./site-footer.module.css";

type Props = { clubName: string; cafeUrl: string; instagramUrl: string; email: string; year: string };

function CafeIcon() {
  // 일반 커피잔(네이버 카페 로고를 따라 그리지 않는다)
  return (
    <svg viewBox="0 0 24 24" aria-hidden focusable="false">
      <path d="M4 9h12v4.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" />
      <path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 3.5c-.6.8-.6 1.7 0 2.5M11.5 3.5c-.6.8-.6 1.7 0 2.5" />
      <path d="M3.5 21h14" />
    </svg>
  );
}

function CameraIcon() {
  // 일반 카메라 선 그림
  return (
    <svg viewBox="0 0 24 24" aria-hidden focusable="false">
      <path d="M3.5 8.5A2 2 0 0 1 5.5 6.5h2L9 4.5h6l1.5 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9Z" />
      <circle cx="12" cy="13" r="3.6" />
      <circle cx="17.3" cy="9.6" r=".4" />
    </svg>
  );
}

export function SiteFooter({ clubName, cafeUrl, instagramUrl, email, year }: Props) {
  return (
    <footer className={`site-footer ${styles.footer}`}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <p className={styles.logo}>
            <Image src="/images/hihigh-original-hand.png" alt="" width={52} height={52} />
            <span>{clubName}</span>
          </p>
          <p className={styles.tagline}>작은 실천이 모여 큰 변화를 만듭니다.</p>
        </div>

        <ul className={styles.contacts}>
          {cafeUrl && (
            <li className={`${styles.item} ${styles.iconItem}`}>
              <span className={styles.label}>NAVER CAFE</span>
              <a className={styles.icon} href={cafeUrl} target="_blank" rel="noopener noreferrer" aria-label="하이하이 네이버 카페 열기">
                <CafeIcon />
              </a>
            </li>
          )}
          {instagramUrl && (
            <li className={`${styles.item} ${styles.iconItem}`}>
              <span className={styles.label}>INSTAGRAM</span>
              <a className={styles.icon} href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="하이하이 인스타그램 열기">
                <CameraIcon />
              </a>
            </li>
          )}
          {email && (
            <li className={`${styles.item} ${styles.contact}`}>
              <span className={styles.label}>CONTACT</span>
              <span className={styles.email}>{email}</span>
            </li>
          )}
        </ul>
      </div>

      <div className={styles.bottom}>
        <Link className={styles.sub} href="/privacy">
          개인정보 · 사진 안내
        </Link>
        <p className={styles.copyright}>
          © {year} {clubName}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

// FN-C01 공통 푸터 (2026-11-11 정리): 연한 초록 바탕만으로 구분하는 두 단(장식 선 없음, 두 단 사이 24px).
// ① 왼쪽 CONTACT + 이메일(링크 없는 글자, 선택 · 복사 가능) 두 줄, 오른쪽 네이버 카페 · 인스타그램 원형 버튼(지름 44px, 사이 8px, 연락처와 세로 가운데)
// ② 24px 아래 왼쪽 작은 HI-HIGH(데스크톱은 작은 손 로고 함께), 오른쪽 개인정보 · 사진 안내, 그 아래 왼쪽 저작권.
// D-04(2026-11-16): 저작권 앞 작은 손 마크 — 올리거나 누르면 "이 사이트는 10기 유승연 · 11기 김성현이 만들었어요" 말풍선.
// 버튼은 딥그린 단색 아이콘(카페 = 찻잔 실루엣, 인스타 = 카메라 윤곽)만, 영문 라벨 · 화살표 · 테두리 · 그림자 없음. 접근성 이름은 aria-label.
import Image from "next/image";
import Link from "next/link";
import { COPY } from "@/lib/copy";
import styles from "./site-footer.module.css";

type Props = { clubName: string; cafeUrl: string; instagramUrl: string; email: string; year: string };

/** 찻잔 실루엣(채움). 일반 찻잔 모양이며 네이버 카페 로고를 따라 그리지 않는다. */
export function CafeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden focusable="false">
      <path className={styles.fill} d="M3 8.2h13.6v4.3c0 3.6-2.9 6.5-6.5 6.5h-.6C5.9 19 3 16.1 3 12.5V8.2Z" />
      <path className={styles.line} d="M16.6 9.6h1.6a2.7 2.7 0 0 1 0 5.4h-2" />
      <path className={styles.fill} d="M2 20.2h16.6a.9.9 0 0 1 0 1.8H2a.9.9 0 0 1 0-1.8Z" />
      <path className={styles.line} d="M7.4 2.6c-.8.9-.8 2 0 2.9M11.2 2.6c-.8.9-.8 2 0 2.9" />
    </svg>
  );
}

/** 카메라 윤곽(일반 카메라 선 그림). */
export function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden focusable="false">
      <path className={styles.line} d="M3 8.6c0-1.2.9-2.1 2.1-2.1h2.4L9.1 4.4h5.8l1.6 2.1h2.4c1.2 0 2.1.9 2.1 2.1v9c0 1.2-.9 2.1-2.1 2.1H5.1C3.9 19.7 3 18.8 3 17.6v-9Z" />
      <circle className={styles.line} cx="12" cy="13" r="3.7" />
      <circle className={styles.fill} cx="17.4" cy="9.4" r="1" />
    </svg>
  );
}

/** D-04 만든 사람: 작은 손 마크에 올리거나 누르면 말풍선(스크립트 없이 :hover · :focus-within). 홈 마지막 화면(짙은 바탕)에서는 tone="dark". */
export function MadeBy({ id, tone = "light" }: { id: string; tone?: "light" | "dark" }) {
  return (
    <span className={styles.maker} data-tone={tone}>
      <button type="button" className={styles.hand} aria-label={COPY.madeByLabel} aria-describedby={id}>
        <Image src="/images/hihigh-original-hand.png" alt="" width={22} height={22} />
      </button>
      <span id={id} role="tooltip" className={styles.bubble}>
        {COPY.madeByLead} <b>{COPY.madeByNames}</b>
        {COPY.madeByTail}
      </span>
    </span>
  );
}

export function SiteFooter({ clubName, cafeUrl, instagramUrl, email, year }: Props) {
  return (
    <footer className={`site-footer ${styles.footer}`}>
      <div className={styles.wrap}>
        <div className={styles.top}>
          {email && (
            <p className={styles.contact}>
              <span className={styles.label}>CONTACT</span>
              <span className={styles.email}>{email}</span>
            </p>
          )}
          {(cafeUrl || instagramUrl) && (
            <ul className={styles.links}>
              {cafeUrl && (
                <li>
                  <a className={styles.circle} href={cafeUrl} target="_blank" rel="noopener noreferrer" aria-label="하이하이 네이버 카페 열기">
                    <CafeIcon />
                  </a>
                </li>
              )}
              {instagramUrl && (
                <li>
                  <a className={styles.circle} href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="하이하이 인스타그램 열기">
                    <CameraIcon />
                  </a>
                </li>
              )}
            </ul>
          )}
        </div>

        {/* 아랫단: 왼쪽 저작권 · 오른쪽 개인정보 안내를 같은 줄 · 같은 높이로(손 마크 · 로고는 뺐다, 2026-11-15) */}
        <div className={styles.bottom}>
          <div className={styles.left}>
            <MadeBy id="site-made-by" />
            <p className={styles.copyright}>
              © {year} {clubName}.<span className={styles.rights}> All rights reserved.</span>
            </p>
          </div>
          <Link className={styles.privacy} href="/privacy">
            개인정보 · 사진 안내
          </Link>
        </div>
      </div>
    </footer>
  );
}

// SCR-A13 모집 첫 화면 사진 (FN-A17): 공개 /recruit 첫 화면 배경 사진을 올리고 · 순서를 바꾸고 · 중심점을 정하고 · 지운다.
// 첫 번째 사진이 처음 보이는 사진. 한 장이면 정지 화면, 없으면 초록 그라데이션. 운영진 전용.
// 사진 고르기(브라우저에서 줄이기)와 중심점 미리보기만 클라이언트 조각, 나머지는 <form action>.
import type { Metadata } from "next";
import Link from "next/link";
import { FocusPicker, HeroUploader } from "@/components/admin/recruit-hero-tools";
import { getRecruitHeroForAdmin } from "@/lib/repo/recruit-hero";
import { HERO_MAX } from "@/lib/schemas/recruit-hero";
import { deleteRecruitHeroPhotoFormAction, moveRecruitHeroPhotoFormAction, setRecruitHeroFocusFormAction, uploadRecruitHeroPhotoAction } from "./actions";

export const metadata: Metadata = { title: "모집 첫 화면 사진", robots: { index: false, follow: false } };

export default async function AdminRecruitPhotos({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string }> }) {
  const [hero, sp] = await Promise.all([
    getRecruitHeroForAdmin().catch((error: unknown) => {
      console.warn("[admin:recruit-photos] read failed", error instanceof Error ? error.message : error);
      return null;
    }),
    searchParams,
  ]);
  const photos = hero?.photos ?? [];

  return (
    <>
      {/* BL-83: 폰에서는 이 제목 줄(사이트 설정으로 · 모집 페이지 보기)을 숨긴다 */}
      <header className="admin-top admin-top-desk">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>모집 첫 화면 사진</h1>
        </div>
        <div className="admin-top-actions">
          <Link className="status-pill" href="/admin/settings">
            사이트 설정으로
          </Link>
          <a className="status-pill" href="/recruit" target="_blank" rel="noopener noreferrer">
            모집 페이지 보기
          </a>
        </div>
      </header>
      {sp.msg && (
        <div className="admin-message" role="status">
          {sp.msg}
        </div>
      )}
      {sp.error && (
        <div className="admin-alert" role="alert">
          {sp.error}
        </div>
      )}
      <div className="admin-content">
        {hero && !hero.connected && (
          <div className="admin-alert" role="note">
            지금은 예시 데이터라 사진이 저장되지 않아요. 모집 페이지 첫 화면은 초록 배경으로 보여요.
          </div>
        )}
        {!hero && (
          <div className="admin-alert" role="alert">
            설정을 읽지 못했어요. 잠시 후 새로고침해 주세요.
          </div>
        )}

        <section className="admin-panel">
          <h2>사진 올리기</h2>
          <p className="muted">
            활동하는 모습이 잘 보이는 가로 사진이 좋아요. 왼쪽은 글자가 올라가니 사람은 오른쪽에 있는 사진을 골라 주세요. 최대 {HERO_MAX}장, 6초마다 바뀌어요. 사진이 한 장이면 멈춰 있고, 없으면 초록 배경이
            보여요. 얼굴이 나온 사진은 본인 동의를 받은 것만 올려 주세요.
          </p>
          {hero?.connected && <HeroUploader upload={uploadRecruitHeroPhotoAction} remaining={HERO_MAX - photos.length} />}
        </section>

        {photos.length === 0 && hero?.connected && (
          <section className="admin-panel">
            <p className="muted">아직 올린 사진이 없어요. 지금은 모집 페이지 첫 화면이 초록 배경으로 보여요.</p>
          </section>
        )}

        <ol className="hero-admin-list">
          {photos.map((p, i) => (
            <li key={p.fileId} className="admin-panel">
              <div className="hero-admin-head">
                <h2>
                  {i + 1}번째 사진 {i === 0 && <span className="tag">처음 보이는 사진</span>}
                </h2>
                <div className="resource-actions">
                  <form action={moveRecruitHeroPhotoFormAction}>
                    <input type="hidden" name="fileId" value={p.fileId} />
                    <input type="hidden" name="dir" value="up" />
                    <button className="resource-pill" type="submit" disabled={i === 0} aria-label={`${i + 1}번째 사진 앞으로`}>
                      앞으로
                    </button>
                  </form>
                  <form action={moveRecruitHeroPhotoFormAction}>
                    <input type="hidden" name="fileId" value={p.fileId} />
                    <input type="hidden" name="dir" value="down" />
                    <button className="resource-pill" type="submit" disabled={i === photos.length - 1} aria-label={`${i + 1}번째 사진 뒤로`}>
                      뒤로
                    </button>
                  </form>
                  <details className="resource-edit faq-delete">
                    <summary className="resource-pill resource-pill-quiet">삭제</summary>
                    <form action={deleteRecruitHeroPhotoFormAction} className="resource-form">
                      <input type="hidden" name="fileId" value={p.fileId} />
                      <p className="muted">모집 페이지에서 빼고, 드라이브 파일은 휴지통으로 옮겨요(30일 안에 복구할 수 있어요).</p>
                      <div className="resource-form-actions">
                        <button className="button button-white danger-link" type="submit" aria-label={`${i + 1}번째 사진 삭제`}>
                          사진 삭제
                        </button>
                      </div>
                    </form>
                  </details>
                </div>
              </div>
              <form action={setRecruitHeroFocusFormAction} className="hero-admin-focus">
                <input type="hidden" name="fileId" value={p.fileId} />
                <FocusPicker src={p.src} x={p.x} y={p.y} label={`${i + 1}번째 사진`} />
                <div className="resource-form-actions">
                  <button className="button button-dark" type="submit">
                    중심점 저장
                  </button>
                </div>
              </form>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

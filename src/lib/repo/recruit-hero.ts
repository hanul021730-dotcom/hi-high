import "server-only";
// SCR-A13 모집 첫 화면 사진 (FN-A17). 목록 · 순서 · 중심점은 Config `recruit_hero`, 파일은 드라이브(아카이브 / 현재 기수 / 홍보부 아래 "날짜 모집 첫 화면 사진").
// 쓰기는 활동 사진과 같은 Apps Script 창구(uploadPhoto · trashPhoto · createFolder)를 쓴다. 호출자는 requireAdmin 이후여야 한다.
import { isSheetsConfigured } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { HERO_FOLDER_TITLE, HERO_MAX, moveHero, parseHero, serializeHero, type HeroPhoto } from "@/lib/schemas/recruit-hero";
import { getConfigValueFresh, getSiteConfig, setConfigValue } from "./config";
import { createActivityFolder, trashActivityPhoto, uploadActivityPhoto } from "./uploads";

export type HeroSlide = { src: string; srcSet: string; x: number; y: number };
type Result<T = undefined> = { ok: true; data?: T } | { ok: false; code: "UPSTREAM" | "VALIDATION" | "NOT_FOUND"; message: string };

const NOT_CONNECTED = "시트가 연결되지 않아 저장할 수 없어요(예시 데이터 모드).";

const toSlide = (p: HeroPhoto): HeroSlide => ({
  src: `/api/img/${p.fileId}?w=1600`,
  srcSet: `/api/img/${p.fileId}?w=800 800w, /api/img/${p.fileId}?w=1200 1200w, /api/img/${p.fileId}?w=1600 1600w`,
  x: p.x,
  y: p.y,
});

/** 공개 모집 페이지용. 사진이 없으면 빈 배열(→ 초록 그라데이션). */
export async function getRecruitHeroSlides(): Promise<HeroSlide[]> {
  // 예시 모드(시트 미연결)는 사진 없이 초록 그라데이션
  if (!isSheetsConfigured()) return [];
  const config = await getSiteConfig();
  return parseHero(config.recruit_hero).map(toSlide);
}

/** 운영진 화면용(캐시 없이). */
export async function getRecruitHeroForAdmin(): Promise<{ photos: (HeroPhoto & HeroSlide)[]; connected: boolean }> {
  if (!isSheetsConfigured()) return { photos: [], connected: false };
  const photos = parseHero(await getConfigValueFresh("recruit_hero"));
  return { photos: photos.map((p) => ({ ...p, ...toSlide(p) })), connected: true };
}

async function readFresh(): Promise<HeroPhoto[]> {
  return parseHero(await getConfigValueFresh("recruit_hero"));
}

async function save(photos: HeroPhoto[]): Promise<void> {
  await setConfigValue("recruit_hero", serializeHero(photos));
}

/** 사진 폴더: 설정에 있으면 그것, 없으면 아카이브의 현재 기수 홍보부 폴더 아래에 만들고 설정에 적어 둔다. */
async function ensureFolder(): Promise<Result<string>> {
  const saved = await getConfigValueFresh("recruit_hero_folder_id");
  if (saved) return { ok: true, data: saved };
  const created = await createActivityFolder(todayKST(), HERO_FOLDER_TITLE);
  if (!created.ok) return created;
  await setConfigValue("recruit_hero_folder_id", created.data.folderId);
  return { ok: true, data: created.data.folderId };
}

/** 사진 한 장을 맨 뒤에 추가. bytes는 브라우저에서 줄인 것(1MB 이하). */
export async function addRecruitHeroPhoto(file: { name: string; mimeType: string; bytes: ArrayBuffer }): Promise<Result> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: NOT_CONNECTED };
  try {
    if ((await readFresh()).length >= HERO_MAX) return { ok: false, code: "VALIDATION", message: `사진은 ${HERO_MAX}장까지 둘 수 있어요. 먼저 한 장을 지워 주세요.` };
    const folder = await ensureFolder();
    if (!folder.ok) return folder;
    const uploaded = await uploadActivityPhoto(folder.data!, file);
    if (!uploaded.ok) return uploaded;
    // 업로드하는 동안 다른 창에서 바뀌었을 수 있어 다시 읽고 붙인다
    const latest = await readFresh();
    await save([...latest, { fileId: uploaded.data.fileId, x: 50, y: 50 }]);
    return { ok: true };
  } catch (error) {
    console.warn("[repo:recruit-hero] add failed", error instanceof Error ? error.message : error);
    return { ok: false, code: "UPSTREAM", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

async function update(fileId: string, change: (photos: HeroPhoto[]) => HeroPhoto[]): Promise<Result> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: NOT_CONNECTED };
  try {
    const photos = await readFresh();
    if (!photos.some((p) => p.fileId === fileId)) return { ok: false, code: "NOT_FOUND", message: "사진을 찾을 수 없어요. 새로고침해 주세요." };
    await save(change(photos));
    return { ok: true };
  } catch (error) {
    console.warn("[repo:recruit-hero] update failed", { fileId, error: error instanceof Error ? error.message : error });
    return { ok: false, code: "UPSTREAM", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

export const moveRecruitHeroPhoto = (fileId: string, dir: -1 | 1) => update(fileId, (photos) => moveHero(photos, fileId, dir));

export const setRecruitHeroFocus = (fileId: string, x: number, y: number) => update(fileId, (photos) => photos.map((p) => (p.fileId === fileId ? { ...p, x, y } : p)));

/** 목록에서 빼고, 드라이브 파일은 휴지통으로(실패해도 목록에서는 빠진다). */
export async function deleteRecruitHeroPhoto(fileId: string): Promise<Result<{ note?: string }>> {
  const removed = await update(fileId, (photos) => photos.filter((p) => p.fileId !== fileId));
  if (!removed.ok) return removed;
  const folderId = await getConfigValueFresh("recruit_hero_folder_id");
  if (!folderId) return { ok: true, data: {} };
  const trashed = await trashActivityPhoto(folderId, fileId);
  return { ok: true, data: trashed.ok ? {} : { note: "사이트에서는 뺐어요. 드라이브 파일은 직접 지워 주세요." } };
}

// SCR-A13 모집 첫 화면 사진 (FN-A17): Config `recruit_hero` 한 칸에 사진 목록을 줄로 담는다.
// 한 줄 = `드라이브 파일 ID|가로 중심(0~100)|세로 중심(0~100)`. 줄 순서 = 보이는 순서(첫 줄이 처음 사진).
import { z } from "zod";

export const HERO_MAX = 8;
export const HERO_FOLDER_TITLE = "모집 첫 화면 사진";

export type HeroPhoto = { fileId: string; x: number; y: number };

const FILE_ID_RE = /^[A-Za-z0-9_-]{20,80}$/;
const clampPct = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** 잘못된 줄 · 같은 사진은 건너뛴다. 중심점이 없거나 숫자가 아니면 가운데(50). */
export function parseHero(text: string): HeroPhoto[] {
  const out: HeroPhoto[] = [];
  for (const line of text.split(/\r?\n/)) {
    const [id = "", xs = "", ys = ""] = line.split("|").map((s) => s.trim());
    if (!FILE_ID_RE.test(id) || out.some((p) => p.fileId === id)) continue;
    const x = Number(xs);
    const y = Number(ys);
    out.push({ fileId: id, x: xs !== "" && Number.isFinite(x) ? clampPct(x) : 50, y: ys !== "" && Number.isFinite(y) ? clampPct(y) : 50 });
    if (out.length >= HERO_MAX) break;
  }
  return out;
}

export function serializeHero(photos: HeroPhoto[]): string {
  return photos.map((p) => `${p.fileId}|${clampPct(p.x)}|${clampPct(p.y)}`).join("\n");
}

/** 한 칸 앞(-1) · 뒤(+1)로. 끝에서는 그대로. */
export function moveHero(photos: HeroPhoto[], fileId: string, dir: -1 | 1): HeroPhoto[] {
  const i = photos.findIndex((p) => p.fileId === fileId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= photos.length) return photos;
  const next = [...photos];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

const fileId = z.string().regex(FILE_ID_RE, "사진을 찾을 수 없어요.");
const pct = z.coerce.number().min(0).max(100);

export const HeroMoveInputSchema = z.object({ fileId, dir: z.enum(["up", "down"]) });
export const HeroDeleteInputSchema = z.object({ fileId });
export const HeroFocusInputSchema = z.object({ fileId, x: pct, y: pct });

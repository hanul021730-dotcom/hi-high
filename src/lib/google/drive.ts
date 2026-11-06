import "server-only";
// Google Drive API v3 래퍼 (DSGN-03 §4.3). 사진을 읽기만 한다(아카이브 폴더 뷰어). 지원서 파일은 드라이브가 아니라 S3에 둔다(lib/aws/s3.ts).
import { cacheOptions, TAGS } from "@/lib/cache";
import { googleFetch } from "./auth";

const BASE = "https://www.googleapis.com/drive/v3/files";

export type DrivePhoto = { id: string; name: string; mimeType: string; size: number | null; thumbnailLink: string | null };

type FileMeta = { id: string; name: string; mimeType: string; size?: string; thumbnailLink?: string };

/** 활동 폴더의 이미지 전부(이름순, 장수 제한 없음 — 페이지를 넘겨 모두 읽는다). fresh면 캐시 없이(운영진 편집 화면). */
export async function listFolderImages(folderId: string, opts: { fresh?: boolean } = {}): Promise<DrivePhoto[]> {
  const q = encodeURIComponent(`'${folderId}' in parents and mimeType contains 'image/' and trashed=false`);
  const base = `${BASE}?q=${q}&fields=nextPageToken,files(id,name,mimeType,size,thumbnailLink)&orderBy=name&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`;
  const out: DrivePhoto[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const url = pageToken ? `${base}&pageToken=${encodeURIComponent(pageToken)}` : base;
    const res = await googleFetch("drive", url, opts.fresh ? { cache: "no-store" } : cacheOptions(TAGS.drive));
    const data = (await res.json()) as { files?: FileMeta[]; nextPageToken?: string };
    out.push(...(data.files ?? []).map(toPhoto));
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

export async function getFileMeta(fileId: string): Promise<DrivePhoto | null> {
  const res = await googleFetch("drive", `${BASE}/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,thumbnailLink&supportsAllDrives=true`, cacheOptions(TAGS.drive)).catch(() => null);
  if (!res) return null;
  return toPhoto((await res.json()) as FileMeta);
}

/** 썸네일(크기 지정) 또는 원본 바이트. 썸네일 링크는 짧게 캐시되므로 서버에서 바로 받아 넘긴다. */
export async function fetchImageBytes(file: DrivePhoto, width: number): Promise<{ bytes: ArrayBuffer; contentType: string } | null> {
  if (file.thumbnailLink) {
    const url = file.thumbnailLink.replace(/=s\d+(-c)?$/, `=w${width}`);
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (res.ok) return { bytes: await res.arrayBuffer(), contentType: res.headers.get("content-type") ?? file.mimeType };
  }
  if (file.size != null && file.size > 4 * 1024 * 1024) return null;
  const res = await googleFetch("drive", `${BASE}/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`, { cache: "no-store" });
  return { bytes: await res.arrayBuffer(), contentType: res.headers.get("content-type") ?? file.mimeType };
}

function toPhoto(f: FileMeta): DrivePhoto {
  return { id: f.id, name: f.name, mimeType: f.mimeType, size: f.size ? Number(f.size) : null, thumbnailLink: f.thumbnailLink ?? null };
}

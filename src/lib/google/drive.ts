import "server-only";
// Google Drive API v3 래퍼 (DSGN-03 §4.3). 사진은 읽기만(아카이브 폴더 뷰어), 지원서는 recruit/ 아래에만 쓴다(편집자, drive.file).
import { cacheOptions, TAGS } from "@/lib/cache";
import { googleFetch, UpstreamError } from "./auth";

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

// ── 지원서 업로드 (FN-P15a). recruit/ 아래에만 쓴다. 파일 내용은 로그 · 응답에 남기지 않는다. ──

const FOLDER_MIME = "application/vnd.google-apps.folder";

/** parent 바로 아래 이름이 같은 폴더를 찾고, 없으면 만든다(기수 폴더 1회). */
export async function ensureChildFolder(parentId: string, name: string): Promise<string> {
  const escaped = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const q = encodeURIComponent(`'${parentId}' in parents and name = '${escaped}' and mimeType = '${FOLDER_MIME}' and trashed=false`);
  const found = await googleFetch("drive", `${BASE}?q=${q}&fields=files(id)&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`, { cache: "no-store" });
  const existing = ((await found.json()) as { files?: { id: string }[] }).files?.[0]?.id;
  if (existing) return existing;
  const created = await googleFetch("drive", `${BASE}?fields=id&supportsAllDrives=true`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] }),
    cache: "no-store",
  });
  return ((await created.json()) as { id: string }).id;
}

/** 폴더 안 파일 이름 목록(같은 이름 피하기용). */
export async function listFolderFileNames(folderId: string): Promise<string[]> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await googleFetch("drive", `${BASE}?q=${q}&fields=files(name)&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true`, { cache: "no-store" });
  return (((await res.json()) as { files?: { name: string }[] }).files ?? []).map((f) => f.name);
}

/** multipart 업로드(10MB 이하라 resumable 불필요). 바이트는 메모리에서 바로 보내고 디스크에 쓰지 않는다. */
export async function uploadFile(input: { folderId: string; name: string; mimeType: string; bytes: ArrayBuffer | Uint8Array }): Promise<{ id: string; webViewLink: string }> {
  const boundary = `hihigh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const meta = JSON.stringify({ name: input.name, parents: [input.folderId] });
  const head = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${input.mimeType || "application/octet-stream"}\r\n\r\n`;
  const tail = `\r\n--${boundary}--`;
  const body = new Blob([head, input.bytes as BlobPart, tail]);
  const res = await googleFetch("drive", "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink&supportsAllDrives=true", {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  const data = (await res.json()) as { id: string; webViewLink?: string };
  return { id: data.id, webViewLink: data.webViewLink ?? `https://drive.google.com/file/d/${data.id}/view` };
}

/** 지원서 삭제(30일 삭제, 서비스 계정 소유 파일). 이미 없으면(404) 성공으로 본다. */
export async function deleteFile(fileId: string): Promise<void> {
  try {
    await googleFetch("drive", `${BASE}/${encodeURIComponent(fileId)}?supportsAllDrives=true`, { method: "DELETE", cache: "no-store" });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return;
    throw error;
  }
}

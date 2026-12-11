import "server-only";
// 지원서 파일 저장소: AWS S3 (FN-P15a · A11). 파일은 지원자 브라우저가 서명된 주소로 S3에 직접 올린다 — 사이트 서버를 거치지 않으므로
// 서버 요청 크기 한도(Server Action 1MB · Vercel 4.5MB)와 무관하다. 버킷은 비공개이고, 읽기는 운영진에게만 5분짜리 주소로 준다.
// 파일 내용 · 서명된 주소 · 키는 로그에 남기지 않는다.
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env, isRecruitStorageConfigured } from "@/lib/env";

export const UPLOAD_URL_TTL_SECONDS = 10 * 60;
export const DOWNLOAD_URL_TTL_SECONDS = 5 * 60;

let cached: S3Client | undefined;

function client(): S3Client {
  if (cached) return cached;
  if (!isRecruitStorageConfigured()) throw new Error("지원서 저장소(S3)가 연결되지 않았어요");
  const e = env();
  cached = new S3Client({
    region: e.RECRUIT_S3_REGION,
    credentials: { accessKeyId: e.RECRUIT_S3_ACCESS_KEY_ID!, secretAccessKey: e.RECRUIT_S3_SECRET_ACCESS_KEY! },
    // 기본값은 서명된 주소에 "빈 본문의 체크섬"을 넣어 브라우저 업로드가 거절된다 → 필요한 요청에만 계산
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return cached;
}

function bucket(): string {
  return env().RECRUIT_S3_BUCKET!;
}

/**
 * 업로드용 서명 주소(PUT, 10분). 크기(Content-Length)가 서명에 들어가므로 신고한 크기와 다른 파일은 S3가 거절한다.
 * 브라우저는 돌려받은 headers를 그대로 붙여 보낸다.
 */
export async function presignUpload(input: { key: string; contentType: string; size: number }): Promise<{ url: string; headers: Record<string, string> }> {
  const contentType = input.contentType || "application/octet-stream";
  const url = await getSignedUrl(client(), new PutObjectCommand({ Bucket: bucket(), Key: input.key, ContentType: contentType, ContentLength: input.size }), { expiresIn: UPLOAD_URL_TTL_SECONDS });
  return { url, headers: { "Content-Type": contentType } };
}

/** 올라온 파일의 크기. 없으면 null. */
export async function getObjectSize(key: string): Promise<number | null> {
  try {
    const head = await client().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return head.ContentLength ?? 0;
  } catch (error) {
    if (error instanceof S3ServiceException && (error.$metadata.httpStatusCode === 404 || error.name === "NotFound" || error.name === "NoSuchKey")) return null;
    throw error;
  }
}

/** 파일 삭제. 이미 없어도 성공으로 본다(S3는 없는 키 삭제에 204). */
export async function deleteObject(key: string): Promise<void> {
  await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

/** 운영진 다운로드용 서명 주소(GET, 5분). 브라우저에서 열리지 않고 내려받아지도록 attachment로 고정한다. */
export async function presignDownload(key: string, fileName: string): Promise<string> {
  const ascii = fileName.replace(/[^\x20-\x7e]+/g, "_").replace(/["\\]/g, "_") || "application";
  const disposition = `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: bucket(), Key: key, ResponseContentDisposition: disposition, ResponseContentType: "application/octet-stream" }), { expiresIn: DOWNLOAD_URL_TTL_SECONDS });
}

/** 폴더(prefix) 아래 파일 목록: 키 · 크기 · 올라온 시각(ms). 접수 점검(FN-A11a)용 — 파일 내용은 읽지 않는다. 1,000개씩 이어서 읽는다. */
export async function listObjects(prefix: string): Promise<{ key: string; size: number; modifiedAt: number }[]> {
  const found: { key: string; size: number; modifiedAt: number }[] = [];
  let token: string | undefined;
  do {
    const page = await client().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token }));
    for (const o of page.Contents ?? []) {
      if (o.Key) found.push({ key: o.Key, size: o.Size ?? 0, modifiedAt: o.LastModified?.getTime() ?? 0 });
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return found;
}

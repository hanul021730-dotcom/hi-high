// 환경변수의 유일한 입구 (DEV-01 §11). 다른 파일에서 process.env를 읽지 않는다.
// 값이 없어도 죽지 않고 '예시 데이터' 모드로 동작한다(ADR-01 보완, API 명세서 6장).
import { z } from "zod";

const ServerEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  SHEET_ID: z.string().min(10).optional(),
  GOOGLE_SA_CLIENT_EMAIL: z.email().optional(),
  GOOGLE_SA_PRIVATE_KEY: z
    .string()
    .min(100)
    .transform((v) => v.replace(/\\n/g, "\n"))
    .optional(),
  // 새 신청 사이트(apply.hi-high.kr) API 주소 + 읽기 전용 일정 비밀값(32자 이상, 신청 사이트 deploy.ps1 의 apply-reader-secret.txt 와 같은 값).
  // 13기부터의 활동을 GET {주소}/reader/activities 로 읽는다. 둘 중 하나라도 없으면 12기까지의 고정 사본만 보인다.
  APPLY_READER_API_BASE: z.url().optional(),
  APPLY_READER_SECRET: z.string().min(32).optional(),
  ADMIN_PASSWORD_HASH_B64: z.string().min(20).optional(),
  SESSION_SECRET: z.string().min(32).optional(),
  REVALIDATE_SECRET: z.string().min(16).optional(),
  // 신청 사이트 임원진 로그인 넘기기 토큰 서명 키 (FN-A01a, ADR-18). 신청 사이트 deploy.sh의 APPLY_SSO_SECRET과 같은 값.
  APPLY_SSO_SECRET: z.string().min(32).optional(),
  // 새 신청 사이트(hihigh-apply) API 주소 — 인사이트의 기수별 활동 신청 추이를 GET {주소}/stats/seasons 로 읽는다 (FN-A19a, BL-83). 숫자만, 인증 없음.
  APPLY_STATS_API_BASE: z.url().optional(),
  // 운영진 활동 작성: 사진 · 폴더를 공용 계정 드라이브에 저장하는 Apps Script 웹 앱 (FN-A12, apps-script/SiteUpload.gs)
  APPS_SCRIPT_UPLOAD_URL: z.url().optional(),
  APPS_SCRIPT_UPLOAD_SECRET: z.string().min(24).optional(),
  // 지원서 파일 저장소: AWS S3 (FN-P15a, src/lib/aws/s3.ts). Vercel이 AWS_* 이름을 예약해 두어 RECRUIT_S3_* 로 받는다.
  RECRUIT_S3_BUCKET: z.string().min(3).max(63).optional(),
  RECRUIT_S3_REGION: z.string().min(5).max(30).default("ap-northeast-2"),
  RECRUIT_S3_ACCESS_KEY_ID: z.string().min(16).max(128).optional(),
  RECRUIT_S3_SECRET_ACCESS_KEY: z.string().min(30).max(128).optional(),
  // 버킷 안 구분 폴더: Preview = dev, Production = prod
  RECRUIT_S3_PREFIX: z
    .string()
    .regex(/^[a-z0-9-]{1,20}$/)
    .default("dev"),
});

type ServerEnv = z.infer<typeof ServerEnvSchema>;

function blankToUndefined(record: NodeJS.ProcessEnv): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(record)) out[k] = v === "" ? undefined : v;
  return out;
}

let cached: ServerEnv | undefined;

/** 검증된 환경변수. 형식이 틀린 값이 있으면 어떤 키인지 알려주며 throw. */
export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = ServerEnvSchema.safeParse(blankToUndefined(process.env));
  if (!parsed.success) {
    const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`환경변수 형식 오류: ${keys} (docs/02_설계/03_API_인터페이스명세서.md 6장)`);
  }
  cached = parsed.data;
  return cached;
}

/** 시트 · 드라이브 연동에 필요한 값이 모두 있는가. 없으면 repo 계층이 예시 데이터를 돌려준다. */
export function isSheetsConfigured(): boolean {
  const e = env();
  return Boolean(e.SHEET_ID && e.GOOGLE_SA_CLIENT_EMAIL && e.GOOGLE_SA_PRIVATE_KEY);
}

/** 운영진 화면에서 사진을 올리는 Apps Script 창구가 연결됐는가. */
export function isUploadConfigured(): boolean {
  const e = env();
  return Boolean(e.APPS_SCRIPT_UPLOAD_URL && e.APPS_SCRIPT_UPLOAD_SECRET);
}

/** 지원서 파일 저장소(S3)와 접수표 서명 키가 모두 준비됐는가. 하나라도 없으면 사이트 제출을 받지 않는다. */
export function isRecruitStorageConfigured(): boolean {
  const e = env();
  return Boolean(e.RECRUIT_S3_BUCKET && e.RECRUIT_S3_ACCESS_KEY_ID && e.RECRUIT_S3_SECRET_ACCESS_KEY && e.SESSION_SECRET);
}

/** 운영진 로그인에 필요한 값이 모두 있는가. */
export function isAuthConfigured(): boolean {
  const e = env();
  return Boolean(e.ADMIN_PASSWORD_HASH_B64 && e.SESSION_SECRET);
}

/** 운영(배포) 환경인가. 쿠키 secure 같은 분기에만 쓴다 — process.env는 이 파일 밖에서 읽지 않는다(DEV-01 §11). */
export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** 브라우저에 공개해도 되는 값만. */
export const publicEnv = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
};

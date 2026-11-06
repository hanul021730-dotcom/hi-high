import "server-only";
// 운영진 활동 작성용 Apps Script 웹 앱 호출 (FN-A12). 서비스 계정은 드라이브 뷰어라 쓰기는 공용 계정 스크립트가 한다.
import { env, isUploadConfigured } from "@/lib/env";

export class AppsScriptError extends Error {
  constructor(
    message: string,
    readonly code: "NOT_CONFIGURED" | "UPSTREAM" | "REJECTED",
  ) {
    super(message);
  }
}

type Reply<T> = ({ ok: true } & T) | { ok: false; code?: string; message?: string };

/** action 하나를 실행하고 결과 JSON을 돌려준다. 실패하면 AppsScriptError. */
export async function callAppsScript<T extends object>(action: string, payload: Record<string, unknown>, timeoutMs = 45_000): Promise<T> {
  if (!isUploadConfigured()) throw new AppsScriptError("사진 저장 창구(Apps Script)가 아직 연결되지 않았어요.", "NOT_CONFIGURED");
  const e = env();
  let res: Response;
  try {
    // 웹 앱은 결과를 googleusercontent.com으로 리다이렉트해서 돌려준다 → redirect: "follow"
    res = await fetch(e.APPS_SCRIPT_UPLOAD_URL!, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: e.APPS_SCRIPT_UPLOAD_SECRET, action, ...payload }),
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new AppsScriptError(`사진 저장 창구에 연결하지 못했어요. (${error instanceof Error ? error.name : "network"})`, "UPSTREAM");
  }
  const text = await res.text();
  let data: Reply<T>;
  try {
    data = JSON.parse(text) as Reply<T>;
  } catch {
    // 405 = 주소가 웹 앱 주소(…/exec)가 아니다. 웹 앱을 브라우저로 열면 주소창이 script.googleusercontent.com/…으로 바뀌는데, 그 주소를 넣으면 이렇게 된다.
    const hint = res.status === 405 ? " APPS_SCRIPT_UPLOAD_URL이 ‘배포 관리 → 웹 앱 → URL’의 …/exec 주소인지 확인해 주세요(브라우저 주소창의 주소가 아니에요)." : " 웹 앱 배포 설정을 확인해 주세요.";
    throw new AppsScriptError(`사진 저장 창구의 응답을 읽지 못했어요(HTTP ${res.status}).${hint}`, "UPSTREAM");
  }
  if (!data.ok) throw new AppsScriptError(data.message || `사진 저장 창구가 요청을 거절했어요(${data.code ?? "오류"}).`, "REJECTED");
  return data as T;
}

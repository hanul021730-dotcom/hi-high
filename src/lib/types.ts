// 서버 액션 공통 응답 (DSGN-03 §2)
export type ActionErrorCode = "UNAUTHORIZED" | "VALIDATION" | "NOT_FOUND" | "CONFLICT" | "UPSTREAM";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: ActionErrorCode; message: string; fieldErrors?: Record<string, string> };

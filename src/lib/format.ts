// 날짜 · 금액 표시 (DEV-01 §10). 저장 형식은 YYYY-MM-DD 문자열, "오늘"은 항상 Asia/Seoul.
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** YYYY-MM-DD 문자열을 연·월·일 숫자로. 형식이 아니면 null. */
export function parseDate(value: string): { y: number; m: number; d: number } | null {
  const m = DATE_RE.exec(value);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

/** 요일 글자. UTC 정오로 만들어 시간대와 무관하게 계산한다. */
export function weekdayOf(value: string): string {
  const p = parseDate(value);
  if (!p) return "";
  return WEEKDAYS[new Date(Date.UTC(p.y, p.m - 1, p.d, 12)).getUTCDay()] ?? "";
}

/** 2026-10-02 → "2026년 10월 2일 (금)" */
export function formatKoreanDate(value: string): string {
  const p = parseDate(value);
  if (!p) return value;
  return `${p.y}년 ${p.m}월 ${p.d}일 (${weekdayOf(value)})`;
}

/** 2026-10-02 → "10.02 (금)" */
export function formatShortDate(value: string): string {
  const p = parseDate(value);
  if (!p) return value;
  return `${String(p.m).padStart(2, "0")}.${String(p.d).padStart(2, "0")} (${weekdayOf(value)})`;
}

/** 2026-10-02 → "2026.10.02" (목록의 작성일처럼 해가 필요한 짧은 표기) */
export function formatDotDate(value: string): string {
  const p = parseDate(value);
  if (!p) return value;
  return `${p.y}.${String(p.m).padStart(2, "0")}.${String(p.d).padStart(2, "0")}`;
}

/** 2026-10 → "2026년 10월" */
export function formatMonth(value: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(value);
  if (!m) return value;
  return `${m[1]}년 ${Number(m[2])}월`;
}

/** 3107447 → "3,107,447원" */
export function formatWon(amount: number): string {
  return `${Math.trunc(amount).toLocaleString("ko-KR")}원`;
}

/** 서울 기준 오늘, YYYY-MM-DD. */
export function todayKST(now: Date = new Date()): string {
  return now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

/** 서울 기준 이번 달, YYYY-MM. */
export function thisMonthKST(now: Date = new Date()): string {
  return todayKST(now).slice(0, 7);
}

/** 서울 기준 현재 일시 "YYYY-MM-DD HH:mm" (시트 updated_at용). */
export function nowKST(now: Date = new Date()): string {
  const date = todayKST(now);
  const time = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit" });
  return `${date} ${time}`;
}

/** 달을 n만큼 이동. "2026-01" + (-1) → "2025-12" */
export function shiftMonth(month: string, delta: number): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) return month;
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + delta;
  const y = Math.floor(total / 12);
  const mo = (total % 12) + 1;
  return `${y}-${String(mo).padStart(2, "0")}`;
}

/** 후기 본문을 빈 줄 기준으로 문단 배열로. HTML로 렌더링하지 않기 위한 전처리. */
export function toParagraphs(body: string): string[] {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 후기 앞부분 요약(캐러셀 설명용). 줄바꿈 · 연속 공백은 하나로, max자를 넘으면 "…". */
export function toExcerpt(body: string, max = 120): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}…` : flat;
}

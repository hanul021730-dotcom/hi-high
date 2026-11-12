// SCR-P01 부서 소개 카드 · SCR-P07 부서 안내: 사이트 설정 글을 화면용으로 나눈다.

/** 핵심 문장: 운영진이 넣은 줄바꿈 그대로(빈 줄은 버림). */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 활동 예시: 가운데점(·) · 쉼표 · 줄바꿈으로 나눈 이름들. */
export function splitExamples(text: string): string[] {
  return text
    .split(/[·•,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

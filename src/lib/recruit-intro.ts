// SCR-P07 ② 모집 안내문 (FN-P15 · FN-A07): 운영진이 쓴 제목 · 본문을 화면용 줄 · 문단으로 나눈다(공개 페이지와 설정 미리보기가 같이 쓴다).
// 제목: 줄바꿈 = 줄. 본문: 빈 줄 = 문단, 줄바꿈 = 줄바꿈. 컬러 이모지는 빼고 글자만. 비면 빈 배열(화면에서 그 자리를 접는다).
const EMOJI = /[\p{Extended_Pictographic}️‍]/gu;

const lines = (text: string) =>
  text
    .replace(EMOJI, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim());

export function titleLines(title: string): string[] {
  return lines(title).filter(Boolean);
}

export function bodyParagraphs(body: string): string[][] {
  const out: string[][] = [[]];
  for (const line of lines(body)) {
    if (line) out.at(-1)!.push(line);
    else if (out.at(-1)!.length > 0) out.push([]);
  }
  return out.filter((p) => p.length > 0);
}

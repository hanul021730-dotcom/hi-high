// SCR-P07 ② 모집 안내문 (FN-P15 · FN-A07): 운영진이 쓴 제목 · 본문을 화면용 줄 · 문단으로 나눈다(공개 페이지와 설정 미리보기가 같이 쓴다).
// 제목: 줄바꿈 = 줄. 본문: 빈 줄 = 문단, 줄바꿈 = 줄바꿈. 컬러 이모지는 빼고 글자만. 비면 빈 배열(화면에서 그 자리를 접는다).
const EMOJI = /[\p{Extended_Pictographic}️‍]/gu;

// 2026-12-14: 괄호는 앞뒤 글자와 한 단어로 묶는다. 브라우저는 `만남(Hi)으로,`의 `)` 뒤를 줄바꿈 자리로 보고,
// 넓은 화면 두 칸 배치 + text-wrap: balance에서 `만남(Hi)│으로,`처럼 단어 중간을 끊었다. 띄어쓰기 자리에서만 줄이 바뀌게
// 괄호 앞뒤(공백이 아닌 글자와 붙은 곳)에 보이지 않는 WORD JOINER(U+2060)를 넣는다. 아주 좁으면 overflow-wrap이 마지막에 끊는다.
const WJ = "⁠";
const keepWords = (line: string) => line.replace(/(?<=\S)(?=[(（[［])/g, WJ).replace(/(?<=[)）\]］])(?=\S)/g, WJ);

const lines = (text: string) =>
  text
    .replace(EMOJI, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => keepWords(l.trim()));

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

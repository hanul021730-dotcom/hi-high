import "server-only";
// Google Sheets API v4 범용 래퍼 (DSGN-03 §4.2, DEV-01 §7).
// 헤더 행으로 열 이름 → 위치를 계산한다. 열 번호를 하드코딩하지 않는다.
import { cacheOptions, type Tag } from "@/lib/cache";
import { env } from "@/lib/env";
import { googleFetch } from "./auth";

const BASE = "https://sheets.googleapis.com/v4/spreadsheets";

export type SheetRow = { rowNumber: number; cells: Record<string, string> };
export type SheetTab = { header: string[]; rows: SheetRow[] };

function sheetId(): string {
  const id = env().SHEET_ID;
  if (!id) throw new Error("SHEET_ID가 없어요");
  return id;
}

/** 0 → A, 25 → Z, 26 → AA */
export function colLetter(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function toTab(values: string[][] | undefined): SheetTab {
  const [headerRaw, ...body] = values ?? [];
  const header = (headerRaw ?? []).map((h) => String(h).trim());
  const rows: SheetRow[] = [];
  body.forEach((line, i) => {
    if (line.every((c) => String(c).trim() === "")) return;
    const cells: Record<string, string> = {};
    header.forEach((name, col) => {
      if (name) cells[name] = String(line[col] ?? "");
    });
    rows.push({ rowNumber: i + 2, cells });
  });
  return { header, rows };
}

type BatchGetResponse = { valueRanges?: { range: string; values?: string[][] }[] };

/**
 * 여러 탭을 한 번에 읽는다. tags가 있으면 Next 캐시(10분)에 태그를 붙이고, 없으면 캐시하지 않는다(운영진 화면).
 * 반환 순서는 요청한 tabs 순서.
 */
export async function readTabs(tabs: string[], opts: { tags?: Tag[] } = {}): Promise<Record<string, SheetTab>> {
  const ranges = tabs.map((t) => `ranges=${encodeURIComponent(`${t}!A:ZZ`)}`).join("&");
  const url = `${BASE}/${sheetId()}/values:batchGet?${ranges}&valueRenderOption=FORMATTED_VALUE&majorDimension=ROWS`;
  const init: RequestInit = opts.tags?.length ? cacheOptions(...opts.tags) : { cache: "no-store" };
  const res = await googleFetch("sheets", url, init);
  const data = (await res.json()) as BatchGetResponse;
  const out: Record<string, SheetTab> = {};
  tabs.forEach((tab, i) => {
    out[tab] = toTab(data.valueRanges?.[i]?.values);
  });
  return out;
}

export type CellUpdate = { tab: string; rowNumber: number; column: string; value: string };

/** 셀 여러 개를 한 번에 갱신. column은 헤더 이름. header는 방금 읽은 탭의 헤더여야 한다. */
export async function updateCells(headers: Record<string, string[]>, updates: CellUpdate[]): Promise<void> {
  if (updates.length === 0) return;
  const data = updates.map((u) => {
    const header = headers[u.tab];
    const col = header?.indexOf(u.column) ?? -1;
    if (!header || col < 0) throw new Error(`${u.tab} 탭에 '${u.column}' 열이 없어요`);
    return { range: `${u.tab}!${colLetter(col)}${u.rowNumber}`, values: [[u.value]] };
  });
  await googleFetch("sheets", `${BASE}/${sheetId()}/values:batchUpdate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ valueInputOption: "USER_ENTERED", data }),
  });
}

/** 헤더 순서대로 행을 추가. 헤더에 없는 키는 무시된다. */
export async function appendRow(tab: string, header: string[], record: Record<string, string>): Promise<void> {
  await appendRows(tab, header, [record]);
}

/** 여러 행을 한 번의 요청으로 추가(기본 문항 넣기처럼 줄이 많을 때 쓰기 한도를 아낀다). */
export async function appendRows(tab: string, header: string[], records: Record<string, string>[]): Promise<void> {
  if (records.length === 0) return;
  const values = records.map((record) => header.map((name) => record[name] ?? ""));
  await googleFetch("sheets", `${BASE}/${sheetId()}/values/${encodeURIComponent(`${tab}!A:A`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ values }),
  });
}

/**
 * 헤더(1행)에 없는 열 이름을 오른쪽 끝에 덧붙이고, 새 헤더를 돌려준다. 이미 다 있으면 그대로.
 * 탭이 처음 만들어진 뒤에 열이 늘어난 경우(예: Faq의 category)에 운영진이 시트를 손대지 않아도 되게 한다.
 */
export async function addHeaderColumns(tab: string, header: string[], names: string[]): Promise<string[]> {
  const missing = names.filter((n) => !header.includes(n));
  if (missing.length === 0) return header;
  await googleFetch("sheets", `${BASE}/${sheetId()}/values/${encodeURIComponent(`${tab}!${colLetter(header.length)}1`)}?valueInputOption=RAW`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ values: [missing] }),
  });
  return [...header, ...missing];
}

/** 행 하나를 시트에서 지운다(아래 행이 위로 당겨진다). rowNumber는 방금 읽은 탭에서 id로 찾은 번호여야 한다. */
export async function deleteRow(tab: string, rowNumber: number): Promise<void> {
  if (!Number.isInteger(rowNumber) || rowNumber < 2) throw new Error("헤더 행은 지울 수 없어요");
  const res = await googleFetch("sheets", `${BASE}/${sheetId()}?fields=sheets.properties(sheetId,title)`, { cache: "no-store" });
  const data = (await res.json()) as { sheets?: { properties: { sheetId: number; title: string } }[] };
  const gid = data.sheets?.find((s) => s.properties.title === tab)?.properties.sheetId;
  if (gid == null) throw new Error(`${tab} 탭이 없어요`);
  await googleFetch("sheets", `${BASE}/${sheetId()}:batchUpdate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [{ deleteDimension: { range: { sheetId: gid, dimension: "ROWS", startIndex: rowNumber - 1, endIndex: rowNumber } } }] }),
  });
}

/** 탭 이름 → gid ("시트에서 열기" 링크용). 1시간 캐시. */
export async function getSheetGid(tab: string): Promise<number | null> {
  const res = await googleFetch("sheets", `${BASE}/${sheetId()}?fields=sheets.properties(sheetId,title)`, { next: { revalidate: 3600 } });
  const data = (await res.json()) as { sheets?: { properties: { sheetId: number; title: string } }[] };
  return data.sheets?.find((s) => s.properties.title === tab)?.properties.sheetId ?? null;
}

/** 탭이 있는지(캐시 없음). 탭이 없으면 values 읽기가 400으로 실패하므로 그 전에 확인할 때 쓴다. */
export async function hasTab(tab: string): Promise<boolean> {
  const res = await googleFetch("sheets", `${BASE}/${sheetId()}?fields=sheets.properties.title`, { cache: "no-store" });
  const data = (await res.json()) as { sheets?: { properties: { title: string } }[] };
  return !!data.sheets?.some((s) => s.properties.title === tab);
}

/** 새 탭을 만들고 1행에 헤더를 쓴다(운영진이 처음 저장할 때 탭이 없으면). */
export async function addTab(tab: string, header: string[]): Promise<void> {
  await googleFetch("sheets", `${BASE}/${sheetId()}:batchUpdate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [{ addSheet: { properties: { title: tab } } }] }),
  });
  await googleFetch("sheets", `${BASE}/${sheetId()}/values/${encodeURIComponent(`${tab}!A1`)}?valueInputOption=RAW`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ values: [header] }),
  });
}

export function sheetUrl(gid: number | null): string {
  return `https://docs.google.com/spreadsheets/d/${sheetId()}/edit${gid == null ? "" : `#gid=${gid}`}`;
}

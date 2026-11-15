// HI-HIGH 신청 사이트(복제본) 데이터 맞추기 — 원본 사이트에서 받은 "신청자 명단 CSV"와 테이블을 같게 만든다.
// import-data.mjs 는 처음 한 번만 쓰는 도구(다시 돌리면 신청이 두 번 들어감)라서, 이미 데이터가 있는 테이블에는 이 파일을 쓴다.
//
//   node sync-data.mjs <csv 경로>            바뀔 내용만 보여 준다(쓰지 않음)
//   node sync-data.mjs <csv 경로> --apply    실제로 쓴다
//
// 하는 일(CSV에 있는 활동만 건드린다 — 복제본에서 직접 만든 활동은 그대로 둔다):
//   - 테이블에 없는 활동: 새로 만든다. 원본 사이트에 지금 공개돼 있으면 정원 · 날짜 · 시간 · 장소 · 공개 · 모집 상태를 그대로,
//     이미 지난 활동이면 활동 ID의 날짜와 신청 수로 추정해 비공개로.
//   - 테이블에 있는 활동: 활동 정보(정원 · 시간 · 장소 · 공개 여부)는 그대로 두고 신청만 CSV와 같게(추가 · 수정 · CSV에 없는 신청 삭제), 인원 수 다시 계산.
//   - 신청이 전부 '활동 취소'인 활동은 cancelled 표시(backend/index.mjs 의 활동 취소와 같은 칸).
//   - 여러 번 돌려도 같은 결과(신청 id는 접수 시각 + 이름으로 정해지고, 이미 있는 신청의 비밀번호 해시는 그대로 둔다).
//   - 새로 들어가는 신청의 비밀번호는 import-data.mjs 와 같이 임시 "0000".
// 패키지 설치 없이 AWS CLI 로 읽고 쓴다(aws configure 가 돼 있어야 함). 이름 등 개인정보는 화면에 찍지 않는다.
// 쓰기 전에 테이블 전체를 --backup 경로(기본: CSV 옆)에 JSON 으로 저장한다 — 레포 안에 두지 말 것.

import { execFileSync } from "node:child_process";
import { createHash, randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const csvPath = args.find((a) => !a.startsWith("--"));
const APPLY = args.includes("--apply");
const STACK = process.env.STACK || "hihigh";
const REGION = process.env.REGION || "ap-northeast-2";
const ORIGIN_API = "https://h2a6g2mjr8.execute-api.ap-northeast-2.amazonaws.com/Prod/activities";
const DEFAULT_PIN = "0000";
if (!csvPath || !fs.existsSync(csvPath)) {
  console.error("CSV 파일 경로를 입력해 주세요. 예: node sync-data.mjs 신청자명단.csv");
  process.exit(1);
}
const backupArg = args.find((a) => a.startsWith("--backup="))?.slice("--backup=".length);

// ---- AWS CLI (출력은 UTF-8로: 한글 Windows 기본 cp949는 이모지에서 죽는다) ----
const awsEnv = { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };
const aws = (...a) => execFileSync("aws", [...a, "--region", REGION, "--output", "json"], { env: awsEnv, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const TABLE =
  process.env.TABLE_NAME ||
  JSON.parse(aws("cloudformation", "describe-stacks", "--stack-name", STACK, "--query", "Stacks[0].Outputs[?OutputKey=='TableName'].OutputValue | [0]"));
if (!TABLE) {
  console.error("테이블 이름을 찾지 못했습니다. 먼저 ./deploy.sh 로 배포를 완료해 주세요.");
  process.exit(1);
}

// ---- DynamoDB JSON ↔ 값 ----
const un = (v) =>
  "S" in v ? v.S : "N" in v ? Number(v.N) : "BOOL" in v ? v.BOOL : "NULL" in v ? null : "M" in v ? Object.fromEntries(Object.entries(v.M).map(([k, x]) => [k, un(x)])) : "L" in v ? v.L.map(un) : v;
const to = (v) =>
  v === null ? { NULL: true } : typeof v === "string" ? { S: v } : typeof v === "number" ? { N: String(v) } : typeof v === "boolean" ? { BOOL: v } : Array.isArray(v) ? { L: v.map(to) } : { M: toItem(v) };
const toItem = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, to(v)]));
const stable = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));

// ---- CSV (따옴표 필드, "" 이스케이프) ----
function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\r") { /* skip */ }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift();
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

const CAT_IN = { "일반 부원": "general", "기자단": "reporter" };
// '활동 취소'는 활동이 통째로 취소된 경우의 표시 — 신청은 취소로 두고 활동에 cancelled 를 단다
const STATUS_IN = { "확정": "confirmed", "대기": "waiting", "취소": "cancelled", "대타 필요": "need_sub", "활동 취소": "cancelled" };
const HOLDS_SEAT = new Set(["confirmed", "need_sub"]);
const iso = (v) => (v ? new Date(v).toISOString() : undefined);
const hashPin = (pin) => { const s = randomBytes(16); return `s1$${s.toString("base64")}$${scryptSync(pin, s, 32).toString("base64")}`; };
const dateFromId = (id) => { const m = id.match(/^ACT-(\d{4})(\d{2})(\d{2})-/); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };

const rows = parseCsv(fs.readFileSync(csvPath, "utf8"));
console.log(`CSV: 신청 ${rows.length}건`);

// ---- 지금 테이블 ----
const scan = JSON.parse(aws("dynamodb", "scan", "--table-name", TABLE));
if (scan.LastEvaluatedKey) { console.error("테이블이 한 번에 읽을 수 있는 크기(1MB)를 넘었습니다. 스크립트를 페이지 단위로 고쳐야 합니다."); process.exit(1); }
const current = new Map(scan.Items.map((raw) => { const o = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, un(v)])); return [`${o.PK}|${o.SK}`, o]; }));
console.log(`테이블 ${TABLE}: 항목 ${current.size}개 (활동 ${[...current.values()].filter((i) => i.type === "ACT").length} · 신청 ${[...current.values()].filter((i) => i.type === "APP").length})`);

// ---- 원본 사이트의 지금 공개 활동 ----
let live = [];
try {
  live = (await (await fetch(ORIGIN_API, { signal: AbortSignal.timeout(10000) })).json()).activities || [];
  console.log(`원본 사이트: 지금 공개된 활동 ${live.length}개`);
} catch {
  console.log("원본 사이트에 연결하지 못했습니다 — 새 활동은 CSV만으로 추정합니다.");
}
const liveById = new Map(live.map((a) => [a.activityId, a]));

// ---- 원하는 상태 만들기 ----
const byActivity = new Map();
for (const r of rows) {
  const id = r["활동 ID"];
  if (!byActivity.has(id)) byActivity.set(id, { title: r["활동명"], rows: [] });
  byActivity.get(id).rows.push(r);
}

const now = new Date().toISOString();
const puts = [], dels = [], report = [];

for (const [actId, { title, rows: appRows }] of byActivity) {
  const PK = `ACT#${actId}`;
  const meta = current.get(`${PK}|META`);
  const liveAct = liveById.get(actId);
  const existingApps = [...current.values()].filter((i) => i.PK === PK && i.type === "APP");
  const byCreated = new Map();
  for (const a of existingApps) byCreated.set(`${a.createdAt}|${a.category}|${a.name}`, a);

  const allCancelled = appRows.every((r) => r["상태"] === "활동 취소");
  const want = new Map(); // SK → item
  let gTaken = 0, rTaken = 0, gWait = 0, rWait = 0;
  const seat = { general: 0, reporter: 0 };
  const activeByName = new Map();
  let added = 0, changed = 0;

  for (const r of appRows) {
    const createdAt = iso(r["접수 시각"]) || now;
    const category = CAT_IN[r["신청 구분"]] || "general";
    const name = r["이름"].trim();
    const status = STATUS_IN[r["상태"]] || "cancelled";
    const old = byCreated.get(`${createdAt}|${category}|${name}`);
    // 신청 id = 접수 시각(대기 순서 보존) + 정해진 꼬리(다시 돌려도 같은 id)
    const id = old?.id || `${String(Date.parse(createdAt)).padStart(15, "0")}-${createHash("sha256").update(`${actId}|${createdAt}|${category}|${name}`).digest("hex").slice(0, 8)}`;
    const item = {
      ...(old || {}),
      PK, SK: `APP#${id}`, type: "APP", gsk: createdAt, id, activityId: actId, category, name,
      pinHash: old?.pinHash || hashPin(DEFAULT_PIN),
      status,
      attendance: r["출석"] === "불참" ? "absent" : "present",
      createdAt,
      updatedAt: old?.updatedAt || createdAt,
      cancelledAt: iso(r["취소 시각"]),
      promotedAt: iso(r["대기 승격 시각"]),
      assignedAsReplacementAt: iso(r["대타 확정 시각"]),
    };
    for (const k of Object.keys(item)) if (item[k] === undefined) delete item[k];
    if (!old) added++;
    else if (stable(old) !== stable(item)) changed++;
    want.set(item.SK, item);
    if (status === "confirmed") { if (category === "reporter") rTaken++; else gTaken++; }
    else if (status === "waiting") { if (category === "reporter") rWait++; else gWait++; }
    if (HOLDS_SEAT.has(status)) seat[category]++;
    if (status !== "cancelled") activeByName.set(name, id); // 나중 접수가 이김(서버와 같음)
  }
  for (const [name, appId] of activeByName) want.set(`NAME#${name}`, { PK, SK: `NAME#${name}`, appId });

  // 활동 정보: 있으면 그대로(인원 수 · 취소 표시만), 없으면 원본 공개 정보 또는 추정
  const date = meta?.date || liveAct?.activityDate || dateFromId(actId) || now.slice(0, 10);
  const time = meta ? meta.time ?? null : liveAct?.startTime || null;
  const base = meta || {
    PK, SK: "META", type: "ACT", id: actId, title,
    kind: liveAct ? (liveAct.type === "BUCKET" ? "bucket" : "volunteer") : /버킷/.test(title) ? "bucket" : "volunteer",
    date, time,
    location: liveAct?.place || "",
    gCap: liveAct?.memberCapacity ?? seat.general,
    rCap: liveAct?.reporterCapacity ?? seat.reporter,
    openAt: liveAct?.memberOpenAt ? new Date(liveAct.memberOpenAt).toISOString() : null,
    isPublic: liveAct ? liveAct.publicStatus === "PUBLIC" : false,
    gOpen: liveAct ? liveAct.memberRecruitmentStatus === "OPEN" : false,
    rOpen: liveAct ? liveAct.reporterRecruitmentStatus === "OPEN" : false,
    ver: 0, gsk: `${date}#${time || "99:99"}`, createdAt: now, updatedAt: now,
  };
  const nextMeta = { ...base, gTaken, rTaken, gWait, rWait };
  if (allCancelled) { nextMeta.cancelled = true; nextMeta.cancelledAt = meta?.cancelledAt || appRows.map((r) => iso(r["취소 시각"])).filter(Boolean).sort().pop() || now; }
  const metaChanged = !meta || stable(meta) !== stable(nextMeta);
  if (meta && metaChanged) { nextMeta.ver = (meta.ver || 0) + 1; nextMeta.updatedAt = now; }
  want.set("META", nextMeta);

  // 차이 계산
  let removed = 0;
  for (const cur of current.values()) {
    if (cur.PK !== PK) continue;
    if (!want.has(cur.SK)) { dels.push({ PK: cur.PK, SK: cur.SK }); if (cur.type === "APP") removed++; }
  }
  for (const [SK, item] of want) {
    const cur = current.get(`${PK}|${SK}`);
    if (!cur || stable(cur) !== stable(item)) puts.push(item);
  }
  report.push({ actId, date, title, isNew: !meta, isPublic: nextMeta.isPublic, cancelled: Boolean(nextMeta.cancelled), apps: appRows.length, added, changed, removed, metaChanged, source: meta ? "기존" : liveAct ? "원본 공개 정보" : "추정(비공개)" });
}

report.sort((a, b) => a.date.localeCompare(b.date));
console.log("\n날짜 | 활동 | 구분 | 공개 | 신청(CSV) | 새 신청 · 바뀜 · 삭제");
for (const r of report) {
  console.log(`${r.date} | ${r.title.slice(0, 26)} | ${r.isNew ? `새 활동 — ${r.source}` : "기존"}${r.cancelled ? " · 활동 취소" : ""} | ${r.isPublic ? "공개" : "비공개"} | ${r.apps} | +${r.added} · ~${r.changed} · -${r.removed}`);
}
const untouched = [...current.values()].filter((i) => i.type === "ACT" && !byActivity.has(i.id));
if (untouched.length) {
  console.log(`\nCSV에 없는 활동 ${untouched.length}개는 건드리지 않습니다(복제본에서 직접 만든 것):`);
  for (const a of untouched) console.log(`  - ${a.date} ${a.title} (${a.isPublic ? "공개" : "비공개"})`);
}
console.log(`\n쓸 항목 ${puts.length}개 · 지울 항목 ${dels.length}개`);

if (!APPLY) {
  console.log("확인만 했습니다(쓰지 않음). 실제로 쓰려면 끝에 --apply 를 붙이세요.");
  process.exit(0);
}
if (!puts.length && !dels.length) { console.log("이미 CSV와 같습니다."); process.exit(0); }

// ---- 백업 → 쓰기 ----
const backupPath = backupArg || path.join(path.dirname(path.resolve(csvPath)), `복제신청사이트_테이블백업_${now.slice(0, 19).replace(/[:T]/g, "-")}.json`);
fs.writeFileSync(backupPath, JSON.stringify(scan));
console.log(`백업: ${backupPath}`);

const reqs = [...dels.map((k) => ({ DeleteRequest: { Key: toItem(k) } })), ...puts.map((i) => ({ PutRequest: { Item: toItem(i) } }))];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hihigh-sync-"));
try {
  for (let i = 0; i < reqs.length; i += 25) {
    let pending = { [TABLE]: reqs.slice(i, i + 25) };
    for (let attempt = 0; attempt < 6 && pending && Object.keys(pending).length; attempt++) {
      const file = path.join(tmp, "req.json");
      // AWS CLI가 file:// 을 Windows 기본 인코딩(cp949)으로 읽어 한글 · 이모지에서 실패한다 → ASCII(\uXXXX)로만 적는다
      fs.writeFileSync(file, JSON.stringify(pending).replace(/[^\x00-\x7f]/g, (c) => String.fromCharCode(92) + "u" + c.charCodeAt(0).toString(16).padStart(4, "0")));
      const out = JSON.parse(aws("dynamodb", "batch-write-item", "--request-items", `file://${file}`));
      pending = out.UnprocessedItems;
      if (pending && Object.keys(pending).length) await new Promise((res) => setTimeout(res, 300 * (attempt + 1)));
    }
    if (pending && Object.keys(pending).length) throw new Error("일부 항목을 쓰지 못했습니다. 다시 실행해 주세요(같은 결과로 이어서 맞춰집니다).");
    process.stdout.write(`\r  ${Math.min(i + 25, reqs.length)} / ${reqs.length}`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log("\n완료했습니다. 다시 실행하면 '이미 CSV와 같습니다'가 나와야 합니다.");

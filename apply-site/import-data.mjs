// HI-HIGH 데이터 가져오기 스크립트
// 원본 사이트에서 CSV 다운로드한 신청자 명단을 그대로 새 DynamoDB 테이블에 심습니다.
// 사용법: TABLE_NAME=<테이블 이름> node import-data.mjs <csv 경로>
//   테이블 이름은 import-data.sh 가 CloudFormation 출력에서 자동으로 찾아 넘겨줍니다.

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, BatchWriteCommand } from "@aws-sdk/lib-dynamodb";
import { randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";

const TABLE = process.env.TABLE_NAME;
const csvPath = process.argv[2];
if (!TABLE) { console.error("TABLE_NAME 환경변수가 필요합니다. import-data.sh 로 실행해 주세요."); process.exit(1); }
if (!csvPath || !fs.existsSync(csvPath)) { console.error("CSV 파일 경로를 입력해 주세요. 예: node import-data.mjs 신청자명단.csv"); process.exit(1); }

const DEFAULT_PIN = "0000"; // 원래 비밀번호는 암호화되어 있어 복구할 수 없으므로, 가져온 신청 전체에 임시로 같은 비밀번호를 지정합니다.

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });
const hashPin = (pin) => { const s = randomBytes(16); return `s1$${s.toString("base64")}$${scryptSync(pin, s, 32).toString("base64")}`; };
const newId = () => `${String(Date.now()).padStart(15, "0")}-${randomBytes(4).toString("hex")}`;
// 대기 순서·대기 승격은 신청 SK(= id)의 사전식 정렬 순서를 그대로 따르므로,
// 가져오는 시각이 아니라 CSV의 실제 접수 시각을 id 앞자리로 써서 원래 순서를 그대로 보존합니다.
const idFromTime = (iso) => `${String(Date.parse(iso) || Date.now()).padStart(15, "0")}-${randomBytes(4).toString("hex")}`;

// ---- 아주 단순한 CSV 파서 (따옴표로 감싼 필드, 필드 안의 큰따옴표는 "" 로 이스케이프) ----
function parseCsv(text) {
  text = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\r") {}
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift();
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

const CAT_IN = { "일반 부원": "general", "기자단": "reporter" };
const STATUS_IN = { "확정": "confirmed", "대기": "waiting", "취소": "cancelled", "대타 필요": "need_sub" };
const HOLDS_SEAT = new Set(["confirmed", "need_sub"]);

const rows = parseCsv(fs.readFileSync(csvPath, "utf8"));
console.log(`CSV에서 ${rows.length}건의 신청을 읽었습니다.`);

// 활동 ID에 날짜가 그대로 들어 있습니다: ACT-YYYYMMDD-해시
function dateFromId(id) {
  const m = id.match(/^ACT-(\d{4})(\d{2})(\d{2})-/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : new Date().toISOString().slice(0, 10);
}

// 지금도 공개되어 있는 활동은 원본 사이트의 실제 공개 API에서 정확한 정원·날짜·장소를 가져와 그대로 사용합니다.
let live = [];
try {
  const r = await fetch("https://h2a6g2mjr8.execute-api.ap-northeast-2.amazonaws.com/Prod/activities");
  live = (await r.json()).activities || [];
  console.log(`원본 사이트에서 현재 공개된 활동 ${live.length}개의 실제 정원·날짜 정보를 가져왔습니다.`);
} catch {
  console.log("원본 사이트에 연결하지 못해 공개 활동 정보 없이 진행합니다 (CSV만으로 추정합니다).");
}
const liveById = new Map(live.map((a) => [a.activityId, a]));

// 활동별로 신청 건을 묶고, 제목에 '버킷'이 있으면 버킷으로, 그 외엔 봉사로 추정합니다.
const byActivity = new Map();
for (const r of rows) {
  const id = r["활동 ID"];
  if (!byActivity.has(id)) byActivity.set(id, { title: r["활동명"], rows: [] });
  byActivity.get(id).rows.push(r);
}

const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const activities = [];
const guessedTypeIds = [];

for (const [id, { title, rows: appRows }] of byActivity) {
  const liveAct = liveById.get(id);
  const counts = { general: 0, reporter: 0 };
  for (const r of appRows) {
    const cat = CAT_IN[r["신청 구분"]];
    const status = STATUS_IN[r["상태"]];
    if (cat && HOLDS_SEAT.has(status)) counts[cat]++;
  }
  const date = liveAct?.activityDate || dateFromId(id);
  let kind;
  if (liveAct) kind = liveAct.type === "BUCKET" ? "bucket" : "volunteer";
  else { kind = /버킷/.test(title) ? "bucket" : "volunteer"; guessedTypeIds.push(id); }

  activities.push({
    id, title, kind, date,
    time: liveAct?.startTime || null,
    location: liveAct?.place || "",
    gCap: liveAct?.memberCapacity ?? counts.general,
    rCap: liveAct?.reporterCapacity ?? counts.reporter,
    openAt: liveAct?.memberOpenAt ? new Date(liveAct.memberOpenAt).toISOString() : null,
    isPublic: liveAct ? liveAct.publicStatus === "PUBLIC" : false,
    gOpen: liveAct ? liveAct.memberRecruitmentStatus === "OPEN" : false,
    rOpen: liveAct ? liveAct.reporterRecruitmentStatus === "OPEN" : false,
    appRows
  });
}

if (guessedTypeIds.length) {
  console.log(`\n참고: 아래 ${guessedTypeIds.length}개 활동은 이미 지난 활동이라 원본에서 유형(봉사/버킷)을 가져올 수 없어 활동명으로 추정했습니다. 다르면 가져온 뒤 활동 관리에서 고쳐주세요.`);
  for (const id of guessedTypeIds) console.log(`  - ${byActivity.get(id).title}`);
}
console.log(`\n참고: 원래 신청 비밀번호는 암호화되어 있어 복구할 수 없습니다. 가져온 모든 신청의 비밀번호는 임시로 "${DEFAULT_PIN}"으로 설정됩니다.\n`);

// ---- DynamoDB 아이템 구성 ----
const putReqs = [];
let totalApps = 0;

for (const a of activities) {
  const actPK = `ACT#${a.id}`;
  const now = new Date().toISOString();
  const gsk = `${a.date}#${a.time || "99:99"}`;

  const parsedApps = a.appRows.map((r) => {
    const createdAt = r["접수 시각"] ? new Date(r["접수 시각"]).toISOString() : now;
    return {
      id: idFromTime(createdAt),
      category: CAT_IN[r["신청 구분"]] || "general",
      name: r["이름"].trim(),
      status: STATUS_IN[r["상태"]] || "cancelled",
      attendance: r["출석"] === "불참" ? "absent" : "present",
      createdAt,
      cancelledAt: r["취소 시각"] ? new Date(r["취소 시각"]).toISOString() : undefined,
      promotedAt: r["대기 승격 시각"] ? new Date(r["대기 승격 시각"]).toISOString() : undefined,
      assignedAsReplacementAt: r["대타 확정 시각"] ? new Date(r["대타 확정 시각"]).toISOString() : undefined
    };
  });

  // 정원 카운트는 '확정'만 포함합니다. '대타 필요'는 취소와 동시에 자리가 비는 상태라서 제외합니다.
  let gTaken = 0, rTaken = 0, gWait = 0, rWait = 0;
  const activeByName = new Map();
  for (const p of parsedApps) {
    const k = p.category === "reporter" ? "r" : "g";
    if (p.status === "confirmed") (k === "r" ? rTaken++ : gTaken++);
    else if (p.status === "waiting") (k === "r" ? rWait++ : gWait++);
    if (p.status !== "cancelled") activeByName.set(p.name, p.id); // 나중 것이 이김 (CSV는 접수 순) — 실제 서버와 같이 '대타 필요'도 이름은 잠긴 상태로 취급
  }

  putReqs.push({
    PutRequest: { Item: {
      PK: actPK, SK: "META", type: "ACT", id: a.id, title: a.title, kind: a.kind,
      date: a.date, time: a.time, location: a.location, gCap: a.gCap, rCap: a.rCap, openAt: a.openAt,
      isPublic: a.isPublic, gOpen: a.gOpen, rOpen: a.rOpen, gTaken, rTaken, gWait, rWait,
      ver: 0, gsk, createdAt: now, updatedAt: now
    } }
  });

  for (const p of parsedApps) {
    totalApps++;
    putReqs.push({
      PutRequest: { Item: {
        PK: actPK, SK: `APP#${p.id}`, type: "APP", gsk: p.createdAt, id: p.id, activityId: a.id,
        category: p.category, name: p.name, pinHash: hashPin(DEFAULT_PIN), status: p.status,
        attendance: p.attendance, createdAt: p.createdAt, updatedAt: p.createdAt,
        cancelledAt: p.cancelledAt, promotedAt: p.promotedAt, assignedAsReplacementAt: p.assignedAsReplacementAt
      } }
    });
  }
  for (const [name, appId] of activeByName) {
    putReqs.push({ PutRequest: { Item: { PK: actPK, SK: `NAME#${name}`, appId } } });
  }
}

console.log(`활동 ${activities.length}개, 신청 ${totalApps}건을 테이블 "${TABLE}" 에 씁니다...`);

for (let i = 0; i < putReqs.length; i += 25) {
  const chunk = putReqs.slice(i, i + 25);
  let req = { [TABLE]: chunk };
  for (let attempt = 0; attempt < 6 && req && Object.keys(req).length; attempt++) {
    const r = await db.send(new BatchWriteCommand({ RequestItems: req }));
    req = r.UnprocessedItems;
    if (req && Object.keys(req).length) await new Promise((res) => setTimeout(res, 200 * (attempt + 1)));
  }
  process.stdout.write(`\r  ${Math.min(i + 25, putReqs.length)} / ${putReqs.length}`);
}
console.log("\n완료되었습니다.");
console.log(`지금 공개 중인 활동 ${activities.filter((a) => a.isPublic).length}개는 원본과 같은 정원·모집 상태로 들어갔고, 지난 활동 ${activities.filter((a) => !a.isPublic).length}개는 비공개로 들어갔습니다.`);

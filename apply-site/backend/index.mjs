// HI-HIGH 활동 신청 시스템 · API (AWS Lambda, Node.js 20)
// 외부 패키지 없이 Lambda 런타임에 포함된 AWS SDK v3 만 사용합니다.
//
// DynamoDB 단일 테이블 구조
//   활동      PK=ACT#<id>  SK=META         type=ACT  gsk=<날짜>#<시간>
//   신청      PK=ACT#<id>  SK=APP#<appId>  type=APP  gsk=<접수시각>
//   이름 잠금 PK=ACT#<id>  SK=NAME#<이름>  (같은 활동 중복 이름 방지)
// 활동 항목의 ver 값으로 동시 수정을 막고, 신청은 정원 조건부 쓰기로 처리합니다.

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient, GetCommand, QueryCommand, UpdateCommand,
  PutCommand, DeleteCommand, TransactWriteCommand, BatchWriteCommand
} from "@aws-sdk/lib-dynamodb";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { verifyAdminToken } from "./admin-token.mjs";

const TABLE = process.env.TABLE_NAME;
const APPLY_SSO_SECRET = process.env.APPLY_SSO_SECRET;
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true }
});

/* ------------------------------------------------------------------ */
/* 공통                                                                */
/* ------------------------------------------------------------------ */

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (m) => new HttpError(400, m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CAT = {
  general:  { cap: "gCap", taken: "gTaken", wait: "gWait", open: "gOpen", label: "일반 부원" },
  reporter: { cap: "rCap", taken: "rTaken", wait: "rWait", open: "rOpen", label: "기자단" }
};
const KINDS = ["volunteer", "bucket"];
const HOLDS_SEAT = new Set(["confirmed"]);   // 정원을 차지하는 상태 (대타 필요는 취소와 동시에 자리가 빠짐)
const REPLACEABLE = new Set(["confirmed", "need_sub"]);   // 대타를 세울 수 있는 상태

const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const fmtKst = (iso) => {
  const d = new Date(Date.parse(iso) + 9 * 3600e3);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
};
const newId = () => `${String(Date.now()).padStart(15, "0")}-${randomBytes(4).toString("hex")}`;
const actKey = (id) => ({ PK: `ACT#${id}`, SK: "META" });
const bySK = (a, b) => (a.SK < b.SK ? -1 : a.SK > b.SK ? 1 : 0);

function cleanName(v, label = "이름") {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  if (!s || s.length > 30) throw bad(`${label}을 1~30자로 입력해 주세요.`);
  return s;
}
function checkPin(v, msg = "신청 비밀번호는 숫자 4자리로 입력해 주세요.") {
  const s = String(v ?? "");
  if (!/^\d{4}$/.test(s)) throw bad(msg);
  return s;
}
function hashPin(pin) {
  const salt = randomBytes(16);
  return `s1$${salt.toString("base64")}$${scryptSync(pin, salt, 32).toString("base64")}`;
}
function verifyPin(pin, stored) {
  const [, s, h] = String(stored).split("$");
  if (!s || !h) return false;
  const a = scryptSync(String(pin), Buffer.from(s, "base64"), 32);
  const b = Buffer.from(h, "base64");
  return a.length === b.length && timingSafeEqual(a, b);
}

const ROLE = { general: "MEMBER", reporter: "REPORTER" };
const ROLE_IN = { MEMBER: "general", REPORTER: "reporter" };
const TYPE = { volunteer: "VOLUNTEER", bucket: "BUCKET" };
const TYPE_IN = { VOLUNTEER: "volunteer", BUCKET: "bucket" };
const STATUS = { confirmed: "CONFIRMED", waiting: "WAITLISTED", need_sub: "REPLACEMENT_NEEDED", cancelled: "CANCELLED" };
const STATUS_IN = { CONFIRMED: "confirmed", WAITLISTED: "waiting", REPLACEMENT_NEEDED: "need_sub", CANCELLED: "cancelled" };
const ROLE_LABEL = { general: "일반 부원", reporter: "기자단" };

// ISO(UTC) → "YYYY-MM-DDTHH:MM:SS+09:00" (화면이 앞 16자를 잘라 datetime-local 에 넣음)
const toKst = (iso) => {
  if (!iso) return "";
  const d = new Date(Date.parse(iso) + 9 * 3600e3);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}+09:00`;
};

const outAct = (a) => ({
  activityId: a.id, name: a.title, type: TYPE[a.kind], activityDate: a.date, startTime: a.time || "",
  place: a.location || "", memberCapacity: a.gCap, reporterCapacity: a.rCap,
  memberOpenAt: toKst(a.openAt), publicStatus: a.isPublic ? "PUBLIC" : "PRIVATE",
  memberRecruitmentStatus: a.gOpen ? "OPEN" : "CLOSED", reporterRecruitmentStatus: a.rOpen ? "OPEN" : "CLOSED",
  confirmedCount: a.gTaken || 0, reporterCount: a.rTaken || 0,
  memberWaitlistCount: a.gWait || 0, reporterWaitlistCount: a.rWait || 0,
  // 활동 취소(2026-11-10, 원본 사이트와 같음): 신청 기록은 그대로 두고 활동만 '취소'로 표시
  activityStatus: a.cancelled ? "CANCELLED" : "ACTIVE",
  createdAt: a.createdAt, updatedAt: a.updatedAt
});

const outApp = (a) => ({
  applicationId: a.id, applicantKey: a.id, activityId: a.activityId, applicantRole: ROLE[a.category],
  name: a.name, status: STATUS[a.status], attendanceStatus: a.attendance === "absent" ? "ABSENT" : "ATTENDED",
  createdAt: a.createdAt, cancelledAt: a.cancelledAt || "", promotedAt: a.promotedAt || "",
  assignedAsReplacementAt: a.assignedAsReplacementAt || "", replacementResolvedAt: a.replacementResolvedAt || ""
});


/* ------------------------------------------------------------------ */
/* 데이터 읽기                                                          */
/* ------------------------------------------------------------------ */

async function queryAll(params) {
  const out = [];
  let ExclusiveStartKey;
  do {
    const r = await db.send(new QueryCommand({ ...params, ExclusiveStartKey }));
    out.push(...(r.Items || []));
    ExclusiveStartKey = r.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return out;
}

async function getActivity(id) {
  const r = await db.send(new GetCommand({ TableName: TABLE, Key: actKey(id), ConsistentRead: true }));
  return r.Item;
}

async function loadActivity(id) {
  const items = await queryAll({
    TableName: TABLE, ConsistentRead: true,
    KeyConditionExpression: "PK = :pk",
    ExpressionAttributeValues: { ":pk": `ACT#${id}` }
  });
  return {
    act: items.find((i) => i.SK === "META"),
    apps: items.filter((i) => i.SK.startsWith("APP#")).sort(bySK),
    all: items
  };
}

function byType(type, fromGsk) {
  return queryAll({
    TableName: TABLE, IndexName: "ByType",
    KeyConditionExpression: fromGsk ? "#t = :t AND gsk >= :g" : "#t = :t",
    ExpressionAttributeNames: { "#t": "type" },
    ExpressionAttributeValues: fromGsk ? { ":t": type, ":g": fromGsk } : { ":t": type }
  });
}

/* ------------------------------------------------------------------ */
/* 활동 단위 변경 (낙관적 잠금)                                         */
/* build(ctx) 는 현재 상태를 보고 바꿀 내용을 정합니다. 그 사이 누군가      */
/* 같은 활동을 바꿨다면 처음부터 다시 계산합니다.                          */
/* ------------------------------------------------------------------ */

function makeCtx(state) {
  const orig = state.apps;
  const apps = state.apps.map((a) => ({ ...a }));
  const act = { ...state.act };
  const updates = new Map();
  const puts = [];
  const actFields = {};
  const ctx = {
    act, apps, dirty: false,
    set(app, fields) {
      Object.assign(app, fields);
      if (!puts.includes(app)) updates.set(app.id, { ...(updates.get(app.id) || {}), ...fields });
      ctx.dirty = true;
    },
    add(app) { apps.push(app); puts.push(app); ctx.dirty = true; },
    setAct(fields) { Object.assign(act, fields); Object.assign(actFields, fields); ctx.dirty = true; },
    taken: (cat) => apps.filter((a) => a.category === cat && HOLDS_SEAT.has(a.status)).length,
    waiting: (cat) => apps.filter((a) => a.category === cat && a.status === "waiting").sort(bySK),
    activeByName: (name) => apps.find((a) => a.name === name && a.status !== "cancelled"),
    // 빈 자리만큼 대기자를 먼저 신청한 순서대로 확정
    promote(cat) {
      const promoted = [];
      for (const w of ctx.waiting(cat)) {
        if (ctx.taken(cat) >= act[CAT[cat].cap]) break;
        ctx.set(w, { status: "confirmed", attendance: "present", promotedAt: new Date().toISOString() });
        promoted.push(w.name);
      }
      return promoted;
    },
    _c: { orig, updates, puts, actFields }
  };
  return ctx;
}

function updateParams(Key, fields) {
  const names = {}, values = {}, parts = [];
  Object.entries(fields).forEach(([k, v], i) => {
    names[`#a${i}`] = k; values[`:a${i}`] = v; parts.push(`#a${i} = :a${i}`);
  });
  return {
    TableName: TABLE, Key, UpdateExpression: `SET ${parts.join(", ")}`,
    ExpressionAttributeNames: names, ExpressionAttributeValues: values
  };
}

function buildTx(state, ctx) {
  const { orig, updates, puts, actFields } = ctx._c;
  const act = ctx.act;
  const now = new Date().toISOString();

  // 인원 수는 항상 실제 신청 목록에서 다시 계산해 저장
  const fields = { ...actFields, updatedAt: now };
  for (const [cat, c] of Object.entries(CAT)) {
    fields[c.taken] = ctx.taken(cat);
    fields[c.wait] = ctx.waiting(cat).length;
  }
  const names = { "#ver": "ver" }, values = { ":v": state.act.ver ?? 0, ":one": 1 };
  const parts = ["#ver = #ver + :one"];
  Object.entries(fields).forEach(([k, v], i) => {
    names[`#f${i}`] = k; values[`:f${i}`] = v; parts.push(`#f${i} = :f${i}`);
  });
  const tx = [{
    Update: {
      TableName: TABLE, Key: actKey(act.id), UpdateExpression: `SET ${parts.join(", ")}`,
      ConditionExpression: "#ver = :v", ExpressionAttributeNames: names, ExpressionAttributeValues: values
    }
  }];

  for (const [id, f] of updates) {
    tx.push({ Update: { ...updateParams({ PK: act.PK, SK: `APP#${id}` }, { ...f, updatedAt: now }), ConditionExpression: "attribute_exists(SK)" } });
  }
  for (const p of puts) {
    tx.push({ Put: { TableName: TABLE, Item: p, ConditionExpression: "attribute_not_exists(SK)" } });
  }

  // 이름 잠금 항목 동기화
  const before = new Map(), after = new Map();
  for (const a of orig) if (a.status !== "cancelled") before.set(a.name, a.id);
  for (const a of ctx.apps) if (a.status !== "cancelled") after.set(a.name, a.id);
  for (const n of before.keys()) {
    if (!after.has(n)) tx.push({ Delete: { TableName: TABLE, Key: { PK: act.PK, SK: `NAME#${n}` } } });
  }
  for (const [n, id] of after) {
    if (before.get(n) !== id) tx.push({ Put: { TableName: TABLE, Item: { PK: act.PK, SK: `NAME#${n}`, appId: id } } });
  }

  if (tx.length > 100) throw bad("한 번에 바뀌는 신청이 너무 많습니다. 정원을 나눠서 늘려 주세요.");
  return tx;
}

async function mutate(activityId, build) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const state = await loadActivity(activityId);
    if (!state.act) throw new HttpError(404, "활동을 찾을 수 없습니다. 목록을 새로고침해 주세요.");
    const ctx = makeCtx(state);
    const result = build(ctx);
    if (!ctx.dirty) return result;
    try {
      await db.send(new TransactWriteCommand({ TransactItems: buildTx(state, ctx) }));
      return result;
    } catch (e) {
      if (e.name === "TransactionCanceledException" || e.name === "TransactionConflictException") {
        await sleep(30 + Math.random() * 100 * (attempt + 1));
        continue;
      }
      throw e;
    }
  }
  throw new HttpError(503, "요청이 몰려 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
}

/* ------------------------------------------------------------------ */
/* 부원용                                                              */
/* ------------------------------------------------------------------ */

async function publicActivities() {
  const items = await byType("ACT", kstToday());
  // 활동 날짜 순이 아니라, 신청이 가장 최근에 열린 활동부터 보여줍니다 (원본 사이트와 동일).
  const openKey = (a) => a.openAt || a.createdAt || "";
  return {
    activities: items.filter((a) => a.isPublic && !a.cancelled)
      .sort((a, b) => openKey(b).localeCompare(openKey(a)))
      .map(outAct)
  };
}

async function publicRoster(id, q) {
  const cat = ROLE_IN[q.applicantRole] || "general";
  const { act, apps } = await loadActivity(id);
  if (!act || !act.isPublic || act.cancelled) throw new HttpError(404, "활동을 찾을 수 없습니다.");
  const mine = apps.filter((a) => a.category === cat);
  return {
    confirmed: mine.filter((a) => HOLDS_SEAT.has(a.status)).map((a) => ({ name: a.name, status: STATUS[a.status] })),
    waitlisted: mine.filter((a) => a.status === "waiting").map((a) => ({ name: a.name, status: STATUS[a.status] }))
  };
}

// 신청: 신청 시작 시각에 몰려도 정원을 넘지 않도록 조건부 쓰기로 한 명씩 처리
async function apply(b) {
  const id = String(b.activityId || "");
  const cat = ROLE_IN[b.applicantRole];
  if (!cat) throw bad("신청 구분이 올바르지 않습니다.");
  const name = cleanName(b.name);
  const pin = checkPin(b.password);
  const pinHash = hashPin(pin);
  const k = CAT[cat];

  for (let attempt = 0; attempt < 12; attempt++) {
    const a = await getActivity(id);
    if (!a || !a.isPublic || a.cancelled) throw bad("신청할 수 없는 활동입니다. 목록을 새로고침해 주세요.");
    if (a.date < kstToday()) throw bad("이미 지난 활동입니다.");
    if (!a[k.cap]) throw bad("이 활동은 해당 구분을 모집하지 않습니다.");
    if (!a[k.open]) throw bad("모집이 마감된 활동입니다.");
    if (cat === "general" && a.openAt && Date.now() < Date.parse(a.openAt)) {
      throw bad(`아직 신청 시작 전입니다. ${fmtKst(a.openAt)}부터 신청할 수 있습니다.`);
    }

    const confirmed = (a[k.taken] || 0) < a[k.cap];
    const appId = newId();
    const now = new Date().toISOString();
    const app = {
      PK: a.PK, SK: `APP#${appId}`, type: "APP", gsk: now, id: appId, activityId: id,
      category: cat, name, pinHash, status: confirmed ? "confirmed" : "waiting",
      attendance: "present", createdAt: now, updatedAt: now
    };
    const upd = confirmed
      ? { expr: "SET #t = if_not_exists(#t, :zero) + :one, #ver = #ver + :one",
          cond: "(attribute_not_exists(#t) OR #t < #c) AND #o = :yes AND isPublic = :yes AND (attribute_not_exists(#x) OR #x = :no)",
          names: { "#t": k.taken, "#c": k.cap, "#o": k.open, "#ver": "ver", "#x": "cancelled" } }
      : { expr: "SET #w = if_not_exists(#w, :zero) + :one, #ver = #ver + :one",
          cond: "#t >= #c AND #o = :yes AND isPublic = :yes AND (attribute_not_exists(#x) OR #x = :no)",
          names: { "#t": k.taken, "#c": k.cap, "#o": k.open, "#w": k.wait, "#ver": "ver", "#x": "cancelled" } };

    try {
      await db.send(new TransactWriteCommand({
        TransactItems: [
          { Update: { TableName: TABLE, Key: actKey(id), UpdateExpression: upd.expr, ConditionExpression: upd.cond,
              ExpressionAttributeNames: upd.names, ExpressionAttributeValues: { ":one": 1, ":zero": 0, ":yes": true, ":no": false } } },
          { Put: { TableName: TABLE, Item: app, ConditionExpression: "attribute_not_exists(SK)" } },
          { Put: { TableName: TABLE, Item: { PK: a.PK, SK: `NAME#${name}`, appId }, ConditionExpression: "attribute_not_exists(SK)" } }
        ]
      }));
    } catch (e) {
      if (e.name === "TransactionCanceledException") {
        if (e.CancellationReasons?.[2]?.Code === "ConditionalCheckFailed") {
          throw bad("이미 같은 이름으로 신청되어 있습니다. 신청 현황에서 확인해 주세요.");
        }
        await sleep(20 + Math.random() * 80);
        continue;
      }
      if (e.name === "TransactionConflictException") { await sleep(20 + Math.random() * 80); continue; }
      throw e;
    }

    if (confirmed) {
      return { status: "CONFIRMED", applicationId: appId, message: `${name} 님의 ${ROLE_LABEL[cat]} 신청이 확정되었습니다. 취소할 때 신청 비밀번호가 필요하니 꼭 기억해 주세요.` };
    }
    const { apps } = await loadActivity(id);
    const no = apps.filter((x) => x.category === cat && x.status === "waiting").findIndex((x) => x.id === appId) + 1;
    return { status: "WAITLISTED", applicationId: appId, waitlistPosition: no, message: `대기 ${no}번으로 접수되었습니다. 확정자가 취소하거나 정원이 늘어나면 순서대로 자동 확정됩니다.` };
  }
  throw new HttpError(503, "신청이 몰려 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
}

// 취소: 빈자리를 채울 대기자가 없고 모집이 마감된 경우 confirmVacancy 확인 후 '대타 필요'로 전환
async function cancel(b) {
  const id = String(b.activityId || "");
  const name = cleanName(b.name, "신청자 이름");
  const pin = checkPin(b.password, "신청 비밀번호 숫자 4자리를 입력해 주세요.");
  const confirmVacancy = b.confirmVacancy === true;

  return mutate(id, (ctx) => {
    const { act } = ctx;
    if (!act.isPublic || act.cancelled) throw bad("취소할 수 없는 활동입니다.");
    if (act.date < kstToday()) throw bad("이미 지난 활동은 취소할 수 없습니다.");
    const app = ctx.activeByName(name);
    if (!app) throw bad("이 이름으로 된 신청 내역이 없습니다. 이름을 다시 확인해 주세요.");
    if (!verifyPin(pin, app.pinHash)) throw bad("신청 비밀번호가 맞지 않습니다.");
    if (app.status === "need_sub") throw bad("이미 대타를 구하는 중입니다. 임원진이 대타를 확정하면 취소가 완료됩니다.");
    const now = new Date().toISOString();

    if (app.status === "waiting") {
      ctx.set(app, { status: "cancelled", cancelledAt: now });
      return { status: "CANCELLED", replacementNeeded: false, message: "대기 신청이 취소되었습니다." };
    }
    const waitingCount = ctx.waiting(app.category).length;
    if (waitingCount > 0 || act[CAT[app.category].open]) {
      ctx.set(app, { status: "cancelled", cancelledAt: now });
      const promoted = ctx.promote(app.category);
      return {
        status: "CANCELLED", replacementNeeded: false,
        message: promoted.length ? `신청이 취소되었고 대기 1번 ${promoted[0]} 님이 확정되었습니다.` : "신청이 취소되었습니다."
      };
    }
    if (!confirmVacancy) {
      return {
        confirmationRequired: true, status: STATUS[app.status],
        message: "모집이 마감되어 빈자리를 채울 대기자가 없습니다. 취소하면 '대타 필요' 상태가 되고, 임원진이 대타를 확정해야 취소가 완료됩니다. 계속할까요?"
      };
    }
    ctx.set(app, { status: "need_sub", cancelledAt: now, replacementRequestedAt: now });
    return {
      status: "REPLACEMENT_NEEDED", replacementNeeded: true,
      message: "'대타 필요' 상태로 바뀌었습니다. 임원진에게 연락해 대타를 구해 주세요. 대타가 확정되면 취소가 완료됩니다."
    };
  });
}

/* ------------------------------------------------------------------ */
/* 임원진용                                                            */
/* ------------------------------------------------------------------ */

async function adminApplications(q) {
  let rows = q.activityId ? (await loadActivity(String(q.activityId))).apps : await byType("APP");
  if (q.status && STATUS_IN[q.status]) rows = rows.filter((a) => a.status === STATUS_IN[q.status]);
  if (q.applicantRole && ROLE_IN[q.applicantRole]) rows = rows.filter((a) => a.category === ROLE_IN[q.applicantRole]);
  rows = rows.map(outApp).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  // 화면이 nextToken 으로 페이지를 이어 받으므로 100건씩 잘라서 전달
  const limit = Math.min(Math.max(parseInt(q.limit || "100", 10) || 100, 1), 500);
  const offset = parseInt(q.nextToken || "0", 10) || 0;
  const page = rows.slice(offset, offset + limit);
  return { applications: page, nextToken: offset + limit < rows.length ? String(offset + limit) : "" };
}

async function adminAttendance(b) {
  if (!["ATTENDED", "ABSENT"].includes(b.attendanceStatus)) throw bad("출석 값이 올바르지 않습니다.");
  try {
    await db.send(new UpdateCommand({
      ...updateParams({ PK: `ACT#${b.activityId}`, SK: `APP#${b.applicationId}` },
        { attendance: b.attendanceStatus === "ABSENT" ? "absent" : "present", updatedAt: new Date().toISOString() }),
      ConditionExpression: "attribute_exists(SK) AND #s = :c",
      ExpressionAttributeNames: { "#a0": "attendance", "#a1": "updatedAt", "#s": "status" },
      ExpressionAttributeValues: { ":a0": b.attendanceStatus === "ABSENT" ? "absent" : "present", ":a1": new Date().toISOString(), ":c": "confirmed" }
    }));
  } catch (e) {
    if (e.name === "ConditionalCheckFailedException") throw new HttpError(404, "확정 상태인 신청만 출석을 바꿀 수 있습니다.");
    throw e;
  }
  return { message: b.attendanceStatus === "ABSENT" ? "불참으로 표시했습니다." : "참여로 표시했습니다." };
}

async function adminRename(b) {
  const name = cleanName(b.name);
  await mutate(String(b.activityId), (ctx) => {
    const app = ctx.apps.find((a) => a.id === b.applicationId);
    if (!app) throw new HttpError(404, "신청 내역을 찾을 수 없습니다.");
    if (app.name === name) return;
    const other = ctx.activeByName(name);
    if (other && other.id !== app.id && app.status !== "cancelled") throw bad(`${name} 님은 이미 이 활동에 신청되어 있습니다.`);
    ctx.set(app, { name });
  });
  return { message: `이름을 ${name}(으)로 수정했습니다.` };
}

async function adminReplacement(b) {
  const name = cleanName(b.replacementName, "대타 이름");
  const pin = checkPin(b.password, "대타 취소 비밀번호는 숫자 4자리로 입력해 주세요.");
  const pinHash = hashPin(pin);
  await mutate(String(b.activityId), (ctx) => {
    const app = ctx.apps.find((a) => a.id === b.originalApplicationId);
    if (!app || !REPLACEABLE.has(app.status)) throw bad("확정 또는 대타 필요 상태인 신청만 대타를 세울 수 있습니다.");
    const other = ctx.activeByName(name);
    if (other && other.id !== app.id) throw bad(`${name} 님은 이미 이 활동에 신청되어 있습니다.`);
    const newAppId = newId(), now = new Date().toISOString();
    ctx.set(app, { status: "cancelled", cancelledAt: now, replacementResolvedAt: now, replacedBy: newAppId });
    ctx.add({
      PK: ctx.act.PK, SK: `APP#${newAppId}`, type: "APP", gsk: now, id: newAppId, activityId: String(b.activityId),
      category: app.category, name, pinHash, status: "confirmed", attendance: "present",
      replaces: app.id, assignedAsReplacementAt: now, createdAt: now, updatedAt: now
    });
  });
  return { message: `${name} 님을 대타로 확정했습니다.` };
}

// 임원진 신청 취소(원본 사이트와 같음): 확정 → 대기자가 있으면 첫 대기자 자동 확정, 없으면 '대타 필요' / 대기 → 취소
async function adminCancelApplication(b) {
  return mutate(String(b.activityId || ""), (ctx) => {
    if (ctx.act.cancelled) throw bad("취소된 활동의 신청은 바꿀 수 없습니다.");
    const app = ctx.apps.find((a) => a.id === b.applicationId);
    if (!app) throw new HttpError(404, "신청 내역을 찾을 수 없습니다.");
    const now = new Date().toISOString();
    if (app.status === "waiting") {
      ctx.set(app, { status: "cancelled", cancelledAt: now, cancelledBy: "admin" });
      return { message: `${app.name} 님의 대기 신청을 취소 처리했습니다.` };
    }
    if (app.status !== "confirmed") throw bad("확정 또는 대기 상태인 신청만 취소 처리할 수 있습니다.");
    if (ctx.waiting(app.category).length > 0) {
      ctx.set(app, { status: "cancelled", cancelledAt: now, cancelledBy: "admin" });
      const promoted = ctx.promote(app.category);
      return { message: `${app.name} 님의 신청을 취소 처리했습니다.${promoted.length ? ` 대기 1번 ${promoted[0]} 님이 확정되었습니다.` : ""}` };
    }
    ctx.set(app, { status: "need_sub", cancelledAt: now, replacementRequestedAt: now, cancelledBy: "admin" });
    return { message: `${app.name} 님의 신청을 '대타 필요'로 바꿨습니다. 대타를 확정하면 취소가 완료됩니다.` };
  });
}

// 활동 취소 · 취소 해제(원본 사이트와 같음): 신청 기록은 그대로, 공개 신청 화면과 월간 MVP 집계에서만 빠짐
async function adminSetActivityCancelled(id, b) {
  const cancelled = b.cancelled === true;
  return mutate(id, (ctx) => {
    if (Boolean(ctx.act.cancelled) === cancelled) return { message: cancelled ? "이미 취소된 활동입니다." : "취소된 활동이 아닙니다." };
    ctx.setAct({ cancelled, cancelledAt: cancelled ? new Date().toISOString() : null });
    return { message: cancelled ? `“${ctx.act.title}” 활동을 취소했습니다.` : `“${ctx.act.title}” 활동의 취소를 해제했습니다.` };
  });
}

function readActivityInput(b) {
  const title = String(b.name ?? "").trim();
  if (!title || title.length > 100) throw bad("활동명을 1~100자로 입력해 주세요.");
  const kind = TYPE_IN[b.type];
  if (!kind) throw bad("활동 유형을 선택해 주세요.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.activityDate || "")) throw bad("활동 날짜를 선택해 주세요.");
  const time = b.startTime ? String(b.startTime).slice(0, 5) : null;
  if (time && !/^\d{2}:\d{2}$/.test(time)) throw bad("시작 시간이 올바르지 않습니다.");
  const cap = (v, label) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 1000) throw bad(`${label} 정원은 0~1000 사이 숫자로 입력해 주세요.`);
    return n;
  };
  // 원본 화면은 신청 시작 시각이 없으면 '신청 시작 전'으로 보여 주므로, 비워 두면 '지금부터'로 저장
  let openAt = new Date().toISOString();
  if (b.memberOpenAt) {
    const t = Date.parse(b.memberOpenAt);
    if (Number.isNaN(t)) throw bad("신청 시작 시각이 올바르지 않습니다.");
    openAt = new Date(t).toISOString();
  }
  return {
    title, kind, date: b.activityDate, time, location: String(b.place ?? "").trim().slice(0, 100),
    gCap: cap(b.memberCapacity, "일반 부원"), rCap: cap(b.reporterCapacity, "기자단"), openAt,
    isPublic: b.publicStatus !== "PRIVATE", gOpen: b.memberRecruitmentStatus !== "CLOSED", rOpen: b.reporterRecruitmentStatus !== "CLOSED",
    gsk: `${b.activityDate}#${time || "99:99"}`
  };
}

async function adminActivities() {
  const items = await byType("ACT");
  return { activities: items.sort((a, b) => b.gsk.localeCompare(a.gsk)).map(outAct) };
}

async function adminCreateActivity(b) {
  const f = readActivityInput(b);
  const id = randomBytes(8).toString("hex");
  const now = new Date().toISOString();
  const item = { ...actKey(id), type: "ACT", id, ...f, gTaken: 0, rTaken: 0, gWait: 0, rWait: 0, ver: 0, createdAt: now, updatedAt: now };
  await db.send(new PutCommand({ TableName: TABLE, Item: item, ConditionExpression: "attribute_not_exists(PK)" }));
  return { message: "활동을 등록했습니다.", activity: outAct(item) };
}

// 수정: 정원을 늘리면 대기자가 순서대로 자동 확정
async function adminUpdateActivity(id, b) {
  const f = readActivityInput(b);
  return mutate(id, (ctx) => {
    ctx.setAct(f);
    const promoted = [...ctx.promote("general"), ...ctx.promote("reporter")];
    return {
      message: promoted.length ? `활동을 수정했습니다. 대기자 ${promoted.length}명(${promoted.join(", ")})이 확정되었습니다.` : "활동을 수정했습니다.",
      promoted, activity: outAct(ctx.act)
    };
  });
}

async function adminDeleteActivity(id, b) {
  const { act, all } = await loadActivity(id);
  if (!act) throw new HttpError(404, "활동을 찾을 수 없습니다.");
  if (act.isPublic || act.gOpen || act.rOpen) {
    throw bad("먼저 활동을 비공개로 전환하고 일반 부원·기자단 모집을 모두 마감해야 삭제할 수 있습니다.");
  }
  if (String(b.confirmationName ?? "").trim() !== act.title.trim()) throw bad("활동명이 일치하지 않습니다.");
  await db.send(new DeleteCommand({ TableName: TABLE, Key: actKey(id) }));
  let rest = all.filter((i) => i.SK !== "META").map((i) => ({ DeleteRequest: { Key: { PK: i.PK, SK: i.SK } } }));
  while (rest.length) {
    const chunk = rest.splice(0, 25);
    let req = { [TABLE]: chunk };
    for (let i = 0; i < 6 && req && Object.keys(req).length; i++) {
      const r = await db.send(new BatchWriteCommand({ RequestItems: req }));
      req = r.UnprocessedItems;
      if (req && Object.keys(req).length) await sleep(100 * (i + 1));
    }
  }
  return { message: "활동과 신청 기록을 영구 삭제했습니다." };
}

// 월간 MVP: 해당 월에 이미 진행된 활동의 확정자 참여/불참 집계 (일반+기자단 통합)
async function adminStats(month) {
  if (!/^\d{4}-\d{2}$/.test(month || "")) throw bad("조회할 월을 선택해 주세요.");
  const today = kstToday();
  const acts = (await byType("ACT")).filter((a) => a.date.startsWith(month) && a.date <= today && !a.cancelled);
  const loaded = await Promise.all(acts.map((a) => loadActivity(a.id)));
  const counts = new Map();
  let attendedCount = 0, absentCount = 0;
  for (const { apps } of loaded) {
    for (const a of apps) {
      if (a.status !== "confirmed") continue;
      if (a.attendance === "absent") { absentCount++; continue; }
      attendedCount++;
      counts.set(a.name, (counts.get(a.name) || 0) + 1);
    }
  }
  const sorted = [...counts].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "ko"));
  let rank = 0;
  const leaderboard = sorted.map(([name, count], i) => {
    if (i === 0 || count !== sorted[i - 1][1]) rank = i + 1;
    return { rank, name, count };
  });
  return {
    month, activityCount: acts.length, attendedCount, absentCount,
    mvp: leaderboard.filter((r) => r.rank === 1).map(({ name, count }) => ({ name, count })), leaderboard
  };
}

/* ------------------------------------------------------------------ */
/* 라우터                                                              */
/* ------------------------------------------------------------------ */

const routes = {
  "GET /activities": () => publicActivities(),
  "GET /activities/{id}/applications": (e) => publicRoster(e.pathParameters.id, e.queryStringParameters || {}),
  "POST /applications": (e, b) => apply(b),
  "POST /applications/cancel": (e, b) => cancel(b),

  "GET /admin/applications": (e) => adminApplications(e.queryStringParameters || {}),
  "PUT /admin/applications/attendance": (e, b) => adminAttendance(b),
  "PUT /admin/applications/name": (e, b) => adminRename(b),
  "POST /admin/applications/replacement": (e, b) => adminReplacement(b),
  "POST /admin/applications/cancel": (e, b) => adminCancelApplication(b),
  "PUT /admin/activities/{id}/cancellation": (e, b) => adminSetActivityCancelled(e.pathParameters.id, b),
  "GET /admin/activities": () => adminActivities(),
  "POST /admin/activities": (e, b) => adminCreateActivity(b),
  "PUT /admin/activities/{id}": (e, b) => adminUpdateActivity(e.pathParameters.id, b),
  "DELETE /admin/activities/{id}": (e, b) => adminDeleteActivity(e.pathParameters.id, b),
  "GET /admin/stats/monthly": (e) => adminStats(e.queryStringParameters?.month)
};

const json = (statusCode, data) => ({
  statusCode, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  body: JSON.stringify(data)
});

export const handler = async (event) => {
  try {
    const fn = routes[event.routeKey];
    if (!fn) throw new HttpError(404, "없는 경로입니다.");
    // 관리자 경로는 하이하이 웹이 서명한 임원진 토큰이 있어야 함 (admin-token.mjs). 2026-11-10 Cognito 인증에서 바꿈
    if (event.routeKey.includes(" /admin/")) {
      const headers = event.headers || {};
      const authHeader = headers.authorization ?? headers.Authorization;
      if (!verifyAdminToken(authHeader, APPLY_SSO_SECRET)) {
        throw new HttpError(401, "로그인이 만료되었습니다. 다시 로그인해 주세요.");
      }
    }
    let body = {};
    if (event.body) {
      const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
      try { body = JSON.parse(raw); } catch { throw bad("요청 형식이 올바르지 않습니다."); }
    }
    return json(200, (await fn(event, body)) ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { message: e.message });
    console.error(e);
    return json(500, { message: "서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." });
  }
};

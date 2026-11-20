/**
 * 인스타그램 인사이트 매일 기록 (FN-A19, BL-76) — 운영진 인사이트 화면(SCR-A15)이 읽는 Insights · InsightsPosts 탭을 채운다.
 *
 * 왜 매일 기록하나: 인스타 API는 계정 숫자(팔로워 · 조회수)의 지난 기록을 오래 주지 않는다. 그래서 하루 한 번 시트에 적어 쌓는다(ADR-27).
 *   게시물 좋아요 · 댓글 · 조회수는 언제든 다시 읽을 수 있어 첫 실행 때 지난 게시물까지 한 번에 채운다.
 *
 * 필요한 것
 *   - SiteUpload.gs (같은 프로젝트): siteIgTarget_ · siteIgGet_ · siteIgErrText_ 를 같이 쓴다.
 *   - 스크립트 속성: SHEET_ID(이 프로젝트가 쓰는 시트 — dev는 club-data-dev, 운영은 club-data), IG_ACCESS_TOKEN, (통합 로그인이면) IG_USER_ID
 *   - 토큰 권한: 통합 로그인 instagram_manage_insights / Instagram 로그인 instagram_business_manage_insights
 *
 * 순서(편집기에서 함수 선택 → 실행)
 *   1) siteCheckInsights       — 권한 확인(로그에 숫자만, 토큰은 쓰지 않음)
 *   2) collectInsightsDaily    — 한 번 실행해 탭을 만들고 채운다
 *   3) installInsightsTrigger  — 매일 새벽 5시 자동 실행 등록(운영 프로젝트에만)
 *
 * 노출 수(impressions)는 2025-04 API에서 없어져 views(조회수)를 쓴다.
 */

const INS_DAY_TAB = 'Insights';
const INS_POST_TAB = 'InsightsPosts';
const INS_DAY_HEADER = ['date', 'followers', 'views', 'reach', 'interactions', 'collected_at'];
const INS_POST_HEADER = ['id', 'posted_at', 'type', 'permalink', 'likes', 'comments', 'views', 'reach', 'saves', 'shares', 'updated_at'];
const INS_TEXT_COLS = ['date', 'collected_at', 'id', 'posted_at', 'type', 'permalink', 'updated_at'];
/**
 * 게시물 인사이트를 다시 읽는 순서 · 양(호출 한도 · 실행 6분 한도 때문에):
 *   ① 아직 한 번도 못 읽은 게시물 → ② 최근 60일 → ③ 오래 안 읽은 게시물. 한 번에 최대 INS_MAX_PER_RUN개, 4분이 넘으면 멈춘다.
 *   못 읽은 게시물은 다음 실행(다음 날, 또는 손으로 다시 실행)에 이어서 읽는다.
 * 인스타 · 구글 쪽 호출 한도(urlfetch rateMax)에 걸리지 않게 5개씩, 묶음 사이 1초 쉰다.
 */
const INS_RECENT_DAYS = 60;
/** 비즈니스(프로페셔널) 계정으로 바꾸기 전에 올린 게시물: 인스타가 인사이트를 주지 않는다(오류 100/2108006). 다시 묻지 않게 updated_at에 이 표시. */
const INS_NA = '없음(프로 계정 전환 전 게시물)';
const INS_NA_SUBCODE = 2108006;
const INS_MAX_PER_RUN = 150;
const INS_BATCH = 5;
const INS_TIME_BUDGET_MS = 4 * 60 * 1000;

/** 매일 실행: 어제 계정 숫자 1줄 + 게시물 숫자 갱신. 같은 날 다시 돌려도 그 날 줄을 덮어쓴다. */
function collectInsightsDaily() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('이미 실행 중이에요. 잠시 후 다시 실행해 주세요.');
  try {
    const t = insTarget_();
    const ss = SpreadsheetApp.openById(insProp_('SHEET_ID'));
    const day = insCollectDay_(t);
    insUpsert_(ss, INS_DAY_TAB, INS_DAY_HEADER, 'date', [day]);
    const posts = insCollectPosts_(t, ss);
    insUpsert_(ss, INS_POST_TAB, INS_POST_HEADER, 'id', posts);
    console.log('기록 완료 · ' + day.date + ' 팔로워 ' + day.followers + ' · 조회수 ' + day.views + ' · 게시물 ' + posts.length + '개 갱신');
  } finally {
    lock.releaseLock();
  }
}

/** 1회 실행: 매일 새벽 5시(서울) 자동 기록. 이미 있으면 지우고 다시 만든다. */
function installInsightsTrigger() {
  ScriptApp.getProjectTriggers()
    .filter((tr) => tr.getHandlerFunction() === 'collectInsightsDaily')
    .forEach((tr) => ScriptApp.deleteTrigger(tr));
  ScriptApp.newTrigger('collectInsightsDaily').timeBased().everyDays(1).atHour(5).inTimezone('Asia/Seoul').create();
  console.log('인사이트 자동 기록 트리거 설치 완료(매일 5시)');
}

/** 권한 확인: 팔로워 수 · 어제 조회수 · 최근 게시물 1개의 인사이트를 로그에. 실패하면 무엇이 빠졌는지 알려 준다. */
function siteCheckInsights() {
  const t = insTarget_();
  const me = siteIgGet_(t.account + '?fields=username,followers_count,media_count&access_token=' + encodeURIComponent(t.token));
  if (me.error) throw new Error('계정 읽기 실패: ' + siteIgErrText_(me.error));
  console.log('계정 @' + me.username + ' · 팔로워 ' + me.followers_count + ' · 게시물 ' + me.media_count);
  const range = insYesterday_();
  const acc = insAccountMetrics_(t, range);
  if (acc.error) {
    console.log('계정 인사이트 실패: ' + siteIgErrText_(acc.error));
    console.log('→ 토큰에 인사이트 권한(통합 로그인 instagram_manage_insights / Instagram 로그인 instagram_business_manage_insights)이 있는지 확인하고 토큰을 다시 만들어 주세요.');
    return;
  }
  console.log(range.date + ' 조회수 ' + acc.views + ' · 도달 ' + acc.reach + ' · 반응 ' + acc.interactions);
  const media = siteIgGet_(t.account + '/media?fields=id,permalink,like_count,comments_count&limit=1&access_token=' + encodeURIComponent(t.token));
  const first = (media.data || [])[0];
  if (!first) return console.log('게시물이 없어요.');
  const ins = insMediaInsights_(t, [first.id])[first.id] || {};
  console.log('최근 게시물 ' + first.permalink + ' · 좋아요 ' + first.like_count + ' · 조회수 ' + insCell_(ins.views) + ' · 도달 ' + insCell_(ins.reach));
  console.log('권한 확인 완료 → collectInsightsDaily를 실행해 주세요.');
}

// ───────────────────────── 수집 ─────────────────────────

function insTarget_() {
  const t = siteIgTarget_(); // SiteUpload.gs
  if (!t) throw new Error('IG_ACCESS_TOKEN 속성이 없어요.');
  return t;
}

/** 어제(서울) 0시 ~ 오늘 0시 유닉스 초. */
function insYesterday_() {
  const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const until = Math.floor(new Date(today + 'T00:00:00+09:00').getTime() / 1000);
  const since = until - 86400;
  return { date: Utilities.formatDate(new Date(since * 1000), 'Asia/Seoul', 'yyyy-MM-dd'), since: since, until: until };
}

function insAccountMetrics_(t, range) {
  const url = t.account + '/insights?metric=views,reach,total_interactions&period=day&metric_type=total_value&since=' + range.since + '&until=' + range.until + '&access_token=' + encodeURIComponent(t.token);
  const data = siteIgGet_(url);
  if (data.error) return { error: data.error };
  const out = { views: '', reach: '', interactions: '' };
  (data.data || []).forEach((m) => {
    const v = m.total_value ? m.total_value.value : m.values && m.values[0] ? m.values[0].value : '';
    if (m.name === 'views') out.views = v;
    if (m.name === 'reach') out.reach = v;
    if (m.name === 'total_interactions') out.interactions = v;
  });
  return out;
}

function insCollectDay_(t) {
  const me = siteIgGet_(t.account + '?fields=followers_count&access_token=' + encodeURIComponent(t.token));
  if (me.error) throw new Error('팔로워 수 읽기 실패: ' + siteIgErrText_(me.error));
  const range = insYesterday_();
  const acc = insAccountMetrics_(t, range);
  if (acc.error) console.warn('계정 인사이트 실패(팔로워만 기록): ' + siteIgErrText_(acc.error));
  return {
    date: range.date,
    followers: me.followers_count,
    views: acc.error ? '' : acc.views,
    reach: acc.error ? '' : acc.reach,
    interactions: acc.error ? '' : acc.interactions,
    collected_at: insNow_(),
  };
}

/** 모든 게시물의 좋아요 · 댓글(목록 한 번에) + 고른 게시물의 조회수 · 도달 · 저장 · 공유. 다시 읽지 않은 게시물은 시트의 예전 값을 지킨다. */
function insCollectPosts_(t, ss) {
  const auth = '&access_token=' + encodeURIComponent(t.token);
  const list = [];
  let url = t.account + '/media?fields=id,timestamp,permalink,media_type,media_product_type,like_count,comments_count&limit=100' + auth;
  for (let page = 0; page < 30 && url; page += 1) {
    const data = siteIgGet_(url);
    if (data.error) throw new Error('게시물 목록 읽기 실패: ' + siteIgErrText_(data.error));
    (data.data || []).forEach((m) => list.push(m));
    url = data.paging && data.paging.next;
  }

  const old = insReadById_(ss, INS_POST_TAB, 'id');
  const cutoff = Utilities.formatDate(new Date(Date.now() - INS_RECENT_DAYS * 86400000), 'Asia/Seoul', 'yyyy-MM-dd');
  const postedAt = (m) => Utilities.formatDate(new Date(String(m.timestamp).replace(/\+0000$/, 'Z')), 'Asia/Seoul', 'yyyy-MM-dd');
  const never = [];
  const recent = [];
  const stale = [];
  list.forEach((m) => {
    const prev = old[m.id];
    const at = prev ? String(prev.updated_at || '') : '';
    if (at === INS_NA) return; // 인사이트가 없는 게시물 — 다시 묻지 않는다
    if (!at) never.push(m.id);
    else if (postedAt(m) >= cutoff) recent.push(m.id);
    else stale.push({ id: m.id, at: at });
  });
  stale.sort((a, b) => a.at.localeCompare(b.at));
  const refresh = never.concat(recent, stale.map((x) => x.id)).slice(0, INS_MAX_PER_RUN);
  const insights = insMediaInsights_(t, refresh);
  const ids = Object.keys(insights);
  const na = ids.filter((id) => insights[id].na).length;
  const left = never.filter((id) => !insights[id]).length;
  console.log(
    '게시물 ' + list.length + '개 중 ' + (ids.length - na) + '개 인사이트 읽음' +
      (na ? ' · 프로 계정 전환 전 게시물 ' + na + '개는 인사이트 없음(좋아요 · 댓글만, 다시 묻지 않음)' : '') +
      (left ? ' · 아직 못 읽은 게시물 ' + left + '개(다음 실행에 이어서)' : ''),
  );

  const now = insNow_();
  return list.map((m) => {
    const prev = old[m.id] || {};
    const ins = insights[m.id];
    const pick = (key) => (ins && ins[key] !== undefined ? ins[key] : prev[key] === undefined ? '' : prev[key]);
    return {
      id: m.id,
      posted_at: postedAt(m),
      type: m.media_product_type === 'REELS' ? 'REELS' : m.media_type,
      permalink: m.permalink || '',
      likes: m.like_count === undefined ? '' : m.like_count, // 좋아요 숨김 게시물은 빈칸
      comments: m.comments_count === undefined ? '' : m.comments_count,
      views: pick('views'),
      reach: pick('reach'),
      saves: pick('saves'),
      shares: pick('shares'),
      updated_at: ins ? (ins.na ? INS_NA : now) : prev.updated_at || '', // 빈칸 = 아직 못 읽음(다음 실행에서 먼저 읽는다)
    };
  });
}

/**
 * 게시물 인사이트를 INS_BATCH개씩, 묶음 사이 1초 쉬며 읽는다. 지원하지 않는 지표가 있어 실패하면 도달 · 저장만 다시 시도.
 * 호출 한도(rateMax)에 걸리면 10초 · 20초 · 30초 쉬고 다시, 그래도 안 되거나 시간이 4분을 넘으면 거기까지 읽은 것만 돌려준다.
 * { id: {views, reach, saves, shares} }
 */
function insMediaInsights_(t, ids) {
  const out = {};
  const started = Date.now();
  const fetchAll = (requests) => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return UrlFetchApp.fetchAll(requests);
      } catch (err) {
        const limited = /rateMax|너무 많이|too many/i.test(String(err && err.message));
        if (!limited || attempt >= 3) throw err;
        console.warn('호출 한도에 걸려 ' + (attempt + 1) * 10 + '초 쉬어요.');
        Utilities.sleep((attempt + 1) * 10000);
      }
    }
  };
  const call = (metrics, batch) =>
    fetchAll(batch.map((id) => ({ url: t.host + '/' + id + '/insights?metric=' + metrics + '&access_token=' + encodeURIComponent(t.token), muteHttpExceptions: true }))).map((res) => {
      try {
        return JSON.parse(res.getContentText());
      } catch (err) {
        return { error: { message: 'HTTP ' + res.getResponseCode() } };
      }
    });
  const read = (data) => {
    const r = {};
    (data.data || []).forEach((m) => {
      const v = m.values && m.values[0] ? m.values[0].value : m.total_value ? m.total_value.value : '';
      if (m.name === 'views') r.views = v;
      if (m.name === 'reach') r.reach = v;
      if (m.name === 'saved') r.saves = v;
      if (m.name === 'shares') r.shares = v;
    });
    return r;
  };
  for (let i = 0; i < ids.length; i += INS_BATCH) {
    if (Date.now() - started > INS_TIME_BUDGET_MS) {
      console.log('시간이 길어져 ' + i + '개까지만 읽었어요. 나머지는 다음 실행에서 이어서 읽어요.');
      break;
    }
    if (i) Utilities.sleep(1000);
    const batch = ids.slice(i, i + INS_BATCH);
    let first;
    try {
      first = call('views,reach,saved,shares', batch);
    } catch (err) {
      console.warn('게시물 인사이트를 더 읽지 못하고 멈춰요(' + i + '개까지 읽음): ' + (err && err.message ? err.message : err));
      break;
    }
    const isNa = (data) => data.error && Number(data.error.error_subcode) === INS_NA_SUBCODE;
    const retry = batch.filter((id, k) => first[k].error && !isNa(first[k]));
    first.forEach((data, k) => {
      if (!data.error) out[batch[k]] = read(data);
      else if (isNa(data)) out[batch[k]] = { na: true };
    });
    if (retry.length) {
      let second;
      try {
        second = call('reach,saved', retry);
      } catch (err) {
        console.warn('게시물 인사이트를 더 읽지 못하고 멈춰요: ' + (err && err.message ? err.message : err));
        break;
      }
      second.forEach((data, k) => {
        if (isNa(data)) out[retry[k]] = { na: true };
        else if (data.error) console.warn('게시물 ' + retry[k] + ' 인사이트 실패: ' + siteIgErrText_(data.error));
        else out[retry[k]] = read(data);
      });
    }
  }
  return out;
}

// ───────────────────────── 시트 (헤더 이름으로 열을 찾는다) ─────────────────────────

function insSheet_(ss, tab, header) {
  let sheet = ss.getSheetByName(tab);
  if (!sheet) {
    sheet = ss.insertSheet(tab);
    sheet.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  const lastCol = Math.max(1, sheet.getLastColumn());
  const have = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const missing = header.filter((h) => have.indexOf(h) < 0);
  if (missing.length) sheet.getRange(1, have.filter(Boolean).length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
  return sheet;
}

function insColumns_(sheet) {
  const cols = {};
  sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0]
    .forEach((h, i) => {
      if (h) cols[String(h).trim()] = i;
    });
  return cols;
}

function insReadById_(ss, tab, keyCol) {
  const sheet = ss.getSheetByName(tab);
  const out = {};
  if (!sheet || sheet.getLastRow() < 2) return out;
  const cols = insColumns_(sheet);
  if (cols[keyCol] === undefined) return out;
  sheet
    .getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn())
    .getValues()
    .forEach((row) => {
      const rec = {};
      Object.keys(cols).forEach((name) => (rec[name] = row[cols[name]]));
      if (rec[keyCol] !== '') out[String(rec[keyCol])] = rec;
    });
  return out;
}

/** key 열이 같은 줄은 덮어쓰고, 없으면 아래에 붙인다. 날짜 · 글자 열은 텍스트 형식으로(시트가 날짜로 바꾸지 않게). */
function insUpsert_(ss, tab, header, keyCol, records) {
  if (!records.length) return;
  const sheet = insSheet_(ss, tab, header);
  const cols = insColumns_(sheet);
  const width = sheet.getLastColumn();
  const lastRow = sheet.getLastRow();
  // 숫자는 원래 값 그대로(getValues) 다시 쓴다 — 표시 값("1,210")을 쓰면 글자가 될 수 있다
  const rows = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, width).getValues() : [];
  const rowOf = {};
  rows.forEach((r, i) => {
    if (r[cols[keyCol]] !== '') rowOf[String(r[cols[keyCol]])] = i;
  });
  records.forEach((rec) => {
    const key = String(rec[keyCol]);
    let i = rowOf[key];
    if (i === undefined) {
      i = rows.length;
      rows.push(new Array(width).fill(''));
      rowOf[key] = i;
    }
    Object.keys(rec).forEach((name) => {
      if (cols[name] !== undefined) rows[i][cols[name]] = rec[name] === null || rec[name] === undefined ? '' : rec[name];
    });
  });
  INS_TEXT_COLS.forEach((name) => {
    if (cols[name] !== undefined) sheet.getRange(2, cols[name] + 1, rows.length, 1).setNumberFormat('@');
  });
  sheet.getRange(2, 1, rows.length, width).setValues(rows);
}

function insNow_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
}

function insCell_(v) {
  return v === undefined || v === '' ? '—' : v;
}

function insProp_(key) {
  const v = PropertiesService.getScriptProperties().getProperty(key);
  if (!v) throw new Error('스크립트 속성이 없습니다: ' + key);
  return v;
}

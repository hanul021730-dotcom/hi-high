/**
 * HI-HIGH 활동 제출 폼 처리 (FN-E01)
 * 설계: docs/02_설계/04_자동화설계서_활동제출폼.md
 *
 * 설치: 스크립트 속성 입력 → installTrigger() 1회 실행 → 권한 승인
 * 재처리: reprocessAll() — 이미 처리된 응답은 건너뛴다(멱등)
 *
 * 스크립트 속성: SHEET_ID, FORM_ID, FOLDER_PROMO, FOLDER_CULTURE,
 *               FOLDER_VOLUNTEER, FOLDER_COMMON, NOTIFY_EMAIL, ADMIN_URL
 *
 * 지원서 접수 알림(10장): installApplicantTrigger() 1회 실행 → Applicants 탭에 새 행이 들어오면
 *               Config.recruit_notify_email(없으면 속성 APPLICANT_NOTIFY_EMAIL → NOTIFY_EMAIL)로 메일.
 *               속성 LAST_APPLICANT_ID로 중복 발송을 막는다. DIGEST_MODE=TRUE면 건수만 보낸다.
 */

const TZ = 'Asia/Seoul';
const TAB = 'Activities';

/** 폼 문항 제목 (폼에서 제목을 바꾸면 여기와 데이터정의서 4장을 같이 바꾼다) */
const QUESTION = {
  dept: '부서',
  type: '활동 유형',
  title: '활동명 (40자 이내)',
  date: '활동일',
  participants: '참여 인원',
  author: '작성자 이름',
  body: '후기 (300~800자 권장)',
  photos: '사진 (최대 10장, 긴 변 1600px 권장)',
  instagram: '인스타그램 게시물 링크 (선택)', // 데이터정의서 4장 문항 9 → instagram_url (FN-P18)
};

const DEPT_FOLDER_PROP = {
  홍보부: 'FOLDER_PROMO',
  문화부: 'FOLDER_CULTURE',
  봉사부: 'FOLDER_VOLUNTEER',
  공통: 'FOLDER_COMMON',
};

// BL-81(2026-11-24): 봉사 · 버킷 · 행사. 구글폼 '활동 유형' 선택지도 같이 바꾼다.
const TYPES = ['봉사', '버킷', '행사'];

const REQUIRED_COLUMNS = [
  'id', 'created_at', 'updated_at', 'source', 'form_response_id', 'dept', 'type',
  'title', 'date', 'participants', 'author', 'body', 'folder_id', 'folder_url',
  'cover_file_name', 'published', 'deleted', 'note',
];

// ───────────────────────── 진입점 ─────────────────────────

/** 1회 실행: 폼 제출 트리거 설치 (기존 트리거는 지우고 다시 만든다) */
function installTrigger() {
  const form = FormApp.openById(prop_('FORM_ID'));
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'onActivitySubmit')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onActivitySubmit').forForm(form).onFormSubmit().create();
  console.log('트리거 설치 완료');
}

/** 폼 제출 트리거 */
function onActivitySubmit(e) {
  processResponse_(e.response);
}

/** 실패분 재처리: 모든 응답을 돌며 아직 시트에 없는 것만 처리 */
function reprocessAll() {
  const form = FormApp.openById(prop_('FORM_ID'));
  let done = 0;
  form.getResponses().forEach((response) => {
    try {
      if (processResponse_(response)) done += 1;
    } catch (err) {
      console.error('재처리 실패', response.getId(), String(err));
    }
  });
  console.log('재처리 완료: ' + done + '건 새로 처리');
}

// ───────────────────────── 처리 ─────────────────────────

/** @return {boolean} 새로 처리했으면 true, 이미 처리된 응답이면 false */
function processResponse_(response) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30 * 1000);
  try {
    const sheet = SpreadsheetApp.openById(prop_('SHEET_ID')).getSheetByName(TAB);
    if (!sheet) throw new Error('탭이 없습니다: ' + TAB);
    const cols = headerIndex_(sheet);
    const responseId = response.getId();
    if (hasResponse_(sheet, cols, responseId)) return false;

    const a = parse_(response);
    const id = uniqueId_(sheet, cols, a.date); // 부수 효과(폴더·이동) 전에 실패하도록 먼저
    const folder = getOrCreateActivityFolder_(a.dept, a.date, a.title);
    a.photoIds.forEach((fileId) => DriveApp.getFileById(fileId).moveTo(folder));

    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    const record = {
      id: id,
      created_at: now,
      updated_at: now,
      source: 'form',
      form_response_id: responseId,
      dept: a.dept,
      type: a.type,
      title: a.title,
      date: a.date,
      participants: a.participants,
      author: a.author,
      body: a.body,
      folder_id: folder.getId(),
      folder_url: folder.getUrl(),
      cover_file_name: '',
      instagram_url: a.instagramUrl,
      published: false,
      deleted: false,
      note: '',
    };
    appendRecord_(sheet, cols, record);
    notify_(record, a.photoIds.length);
    props_().setProperty('FAIL_COUNT', '0');
    return true;
  } catch (err) {
    onFailure_(err, response);
    throw err;
  } finally {
    lock.releaseLock();
  }
}

function parse_(response) {
  const byTitle = {};
  response.getItemResponses().forEach((ir) => {
    byTitle[ir.getItem().getTitle().trim()] = ir.getResponse();
  });
  const get = (key) => byTitle[QUESTION[key]];

  const deptRaw = String(get('dept') || '').trim();
  const typeRaw = String(get('type') || '').trim();
  const title = String(get('title') || '').trim().slice(0, 60);
  const date = String(get('date') || '').trim();
  const author = String(get('author') || '').trim();
  if (!title) throw new Error('활동명이 비어 있습니다');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('활동일 형식 오류: ' + date);
  if (!author) throw new Error('작성자 이름이 비어 있습니다');

  const participantsNum = Number(get('participants'));
  const photos = get('photos');
  return {
    dept: DEPT_FOLDER_PROP[deptRaw] ? deptRaw : '공통',
    type: TYPES.indexOf(typeRaw) >= 0 ? typeRaw : '행사',
    title: title,
    date: date,
    participants: Number.isFinite(participantsNum) && participantsNum > 0 ? Math.floor(participantsNum) : '',
    author: author,
    body: String(get('body') || '').trim(),
    photoIds: Array.isArray(photos) ? photos : photos ? [String(photos)] : [],
    instagramUrl: normalizeInstagram_(get('instagram')),
  };
}

/** 인스타그램 게시물 · 릴스 주소만 정규화(추적 파라미터 제거), 아니면 '' — 사이트 normalizeInstagramUrl과 같은 규칙 */
function normalizeInstagram_(value) {
  const m = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/.exec(String(value || '').trim());
  return m ? 'https://www.instagram.com/' + m[1] + '/' + m[2] + '/' : '';
}

/** 부서 폴더 아래 "YYYY-MM-DD 활동명" 폴더. 같은 이름이 있으면 재사용 */
function getOrCreateActivityFolder_(dept, date, title) {
  const parent = DriveApp.getFolderById(prop_(DEPT_FOLDER_PROP[dept] || 'FOLDER_COMMON'));
  const name = (date + ' ' + title)
    .replace(/[\/\\:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

/** 같은 날짜 id가 겹치지 않을 때까지 최대 5번 다시 만든다 */
function uniqueId_(sheet, cols, date) {
  const last = sheet.getLastRow();
  const ids = last < 2 ? [] : sheet.getRange(2, cols.idx.id + 1, last - 1, 1).getValues().map((r) => String(r[0]));
  for (let i = 0; i < 5; i += 1) {
    const id = makeId_(date);
    if (ids.indexOf(id) < 0) return id;
  }
  throw new Error('id 생성 실패(중복): ' + date);
}

function makeId_(date) {
  const hex = Utilities.getUuid().replace(/-/g, '').slice(0, 4).toLowerCase();
  return 'A-' + date.replace(/-/g, '') + '-' + hex;
}

// ───────────────────────── 시트 ─────────────────────────

/** 헤더 이름 → 0부터 시작하는 열 위치. 필요한 열이 없으면 오류 */
function headerIndex_(sheet) {
  const width = sheet.getLastColumn();
  const header = sheet.getRange(1, 1, 1, width).getValues()[0].map((h) => String(h).trim());
  const idx = {};
  header.forEach((h, i) => {
    if (h) idx[h] = i;
  });
  REQUIRED_COLUMNS.forEach((k) => {
    if (!(k in idx)) throw new Error('Activities 헤더에 열이 없습니다: ' + k);
  });
  return { idx: idx, width: width };
}

function hasResponse_(sheet, cols, responseId) {
  const last = sheet.getLastRow();
  if (last < 2) return false;
  const values = sheet.getRange(2, cols.idx.form_response_id + 1, last - 1, 1).getValues();
  return values.some((r) => String(r[0]) === responseId);
}

function appendRecord_(sheet, cols, record) {
  const row = new Array(cols.width).fill('');
  Object.keys(record).forEach((k) => {
    if (k in cols.idx) row[cols.idx[k]] = record[k]; // 선택 열(instagram_url 등)이 시트에 없으면 건너뛴다
  });
  sheet.appendRow(row);
}

// ───────────────────────── 알림 · 실패 ─────────────────────────

function notify_(record, photoCount) {
  const to = props_().getProperty('NOTIFY_EMAIL');
  if (!to) return;
  const adminUrl = props_().getProperty('ADMIN_URL') || '';
  MailApp.sendEmail({
    to: to,
    subject: '[HI-HIGH] 검수 대기: ' + record.dept + ' · ' + record.title,
    body: [
      '새 활동이 제출됐어요. 사이트 운영진 화면에서 확인 후 공개해 주세요.',
      '',
      '부서: ' + record.dept,
      '활동명: ' + record.title,
      '활동일: ' + record.date,
      '작성자: ' + record.author,
      '사진: ' + photoCount + '장',
      '',
      '검수: ' + adminUrl,
      '사진 폴더: ' + record.folder_url,
    ].join('\n'),
  });
}

function onFailure_(err, response) {
  const p = props_();
  const count = Number(p.getProperty('FAIL_COUNT') || '0') + 1;
  p.setProperty('FAIL_COUNT', String(count));
  console.error('[activity-form] 처리 실패', {
    responseId: response ? response.getId() : null,
    error: String(err),
    failCount: count,
  });
  if (count >= 3) {
    const to = p.getProperty('NOTIFY_EMAIL');
    if (to) {
      MailApp.sendEmail(
        to,
        '[HI-HIGH] 활동 제출 자동화 오류 (' + count + '회 연속)',
        String((err && err.stack) || err) + '\n\nscript.google.com → 실행 기록에서 확인 후 reprocessAll()을 실행하세요.',
      );
    }
  }
}

// ───────────────────────── 유틸 ─────────────────────────

function props_() {
  return PropertiesService.getScriptProperties();
}

function prop_(key) {
  const v = props_().getProperty(key);
  if (!v) throw new Error('스크립트 속성이 없습니다: ' + key);
  return v;
}

// ───────────────────────── 지원서 접수 알림 (FN-P15a, 자동화설계서 10장) ─────────────────────────

const APPLICANT_TAB = 'Applicants';

/** 1회 실행: 스프레드시트 onChange 트리거 설치 (onEdit는 API 쓰기에 반응하지 않는다) */
function installApplicantTrigger() {
  const ss = SpreadsheetApp.openById(prop_('SHEET_ID'));
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'onApplicantChange')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onApplicantChange').forSpreadsheet(ss).onChange().create();
  // 지금 있는 마지막 행은 "이미 본 것"으로 두어 설치 직후 옛 행에 메일이 가지 않게 한다
  const last = lastApplicant_();
  if (last) props_().setProperty('LAST_APPLICANT_ID', last.id);
  console.log('지원서 알림 트리거 설치 완료');
}

/** 시트 onChange 트리거: Applicants 탭에 새 id가 있으면 행마다 메일 1통 */
function onApplicantChange(e) {
  if (e && e.changeType && e.changeType !== 'INSERT_ROW' && e.changeType !== 'OTHER' && e.changeType !== 'EDIT') return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const rows = applicantRows_();
    if (rows.length === 0) return;
    const p = props_();
    const lastId = p.getProperty('LAST_APPLICANT_ID') || '';
    const lastIndex = lastId ? rows.findIndex((r) => r.id === lastId) : -1;
    const fresh = rows.slice(lastIndex + 1).filter((r) => r.id);
    if (fresh.length === 0) return;
    const to = applicantNotifyEmail_();
    if (!to) {
      console.warn('[applicants] 알림 메일 주소가 없어요 (Config.recruit_notify_email 또는 속성 APPLICANT_NOTIFY_EMAIL)');
      return;
    }
    const digest = (p.getProperty('DIGEST_MODE') || '').toUpperCase() === 'TRUE';
    if (digest) {
      MailApp.sendEmail(to, '[지원] 새 지원서 ' + fresh.length + '건', '새 지원서 ' + fresh.length + '건이 접수됐어요.\n\n지원자 관리: ' + applicantsUrl_());
    } else {
      fresh.forEach((r) => {
        MailApp.sendEmail({
          to: to,
          subject: '[지원] ' + r.term + '기 ' + r.name,
          body: ['새 지원서가 접수됐어요.', '', '이름: ' + r.name, '연락처: ' + r.contact, '제출 시각: ' + r.submitted_at, '', '지원서 파일: ' + r.file_url, '지원자 관리: ' + applicantsUrl_()].join('\n'),
        });
      });
    }
    p.setProperty('LAST_APPLICANT_ID', fresh[fresh.length - 1].id);
    p.setProperty('APPLICANT_FAIL_COUNT', '0');
  } catch (err) {
    applicantFailure_(err);
  } finally {
    lock.releaseLock();
  }
}

/** 테스트용: 메일 주소 · 마지막 행을 로그로 */
function applicantStatus() {
  console.log({ to: applicantNotifyEmail_(), last: lastApplicant_(), lastSeen: props_().getProperty('LAST_APPLICANT_ID') });
}

function applicantRows_() {
  const sheet = SpreadsheetApp.openById(prop_('SHEET_ID')).getSheetByName(APPLICANT_TAB);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const header = values[0].map((h) => String(h).trim());
  const col = (name) => header.indexOf(name);
  const get = (row, name) => (col(name) >= 0 ? String(row[col(name)] || '').trim() : '');
  return values.slice(1).map((row) => ({
    id: get(row, 'id'),
    term: get(row, 'term'),
    name: get(row, 'name'),
    contact: get(row, 'contact'),
    submitted_at: get(row, 'submitted_at'),
    file_url: get(row, 'file_url'),
  }));
}

function lastApplicant_() {
  const rows = applicantRows_().filter((r) => r.id);
  return rows.length ? rows[rows.length - 1] : null;
}

/** Config.recruit_notify_email → 속성 APPLICANT_NOTIFY_EMAIL → NOTIFY_EMAIL */
function applicantNotifyEmail_() {
  const sheet = SpreadsheetApp.openById(prop_('SHEET_ID')).getSheetByName('Config');
  if (sheet) {
    const values = sheet.getDataRange().getValues();
    const hit = values.find((row) => String(row[0]).trim() === 'recruit_notify_email');
    if (hit && String(hit[1]).trim()) return String(hit[1]).trim();
  }
  const p = props_();
  return p.getProperty('APPLICANT_NOTIFY_EMAIL') || p.getProperty('NOTIFY_EMAIL') || '';
}

function applicantsUrl_() {
  const p = props_();
  if (p.getProperty('APPLICANTS_URL')) return p.getProperty('APPLICANTS_URL');
  const admin = p.getProperty('ADMIN_URL') || '';
  return admin ? admin.replace(/\/admin.*$/, '') + '/admin/applicants' : '';
}

function applicantFailure_(err) {
  const p = props_();
  const count = Number(p.getProperty('APPLICANT_FAIL_COUNT') || '0') + 1;
  p.setProperty('APPLICANT_FAIL_COUNT', String(count));
  console.error('[applicants] 알림 실패', { error: String(err), failCount: count });
  if (count >= 3) {
    const to = p.getProperty('NOTIFY_EMAIL');
    if (to) MailApp.sendEmail(to, '[HI-HIGH] 지원서 알림 오류 (' + count + '회 연속)', String((err && err.stack) || err));
  }
}

/**
 * HI-HIGH 지원서 접수 알림 (FN-P15a)
 * 설계: docs/02_설계/04_자동화설계서_활동제출폼.md 10장
 *
 * 활동 제출 구글폼 처리(FN-E01)는 2026-11-27에 끝냈다(BL-87): 활동 사진은 신청 사이트에서 올린다.
 * 폼 처리 코드(installTrigger · onActivitySubmit · reprocessAll)는 이 파일에서 지웠다.
 * 편집기 "트리거"에 onActivitySubmit이 남아 있으면 지운다.
 *
 * 설치: installApplicantTrigger() 1회 실행 → Applicants 탭에 새 행이 들어오면
 *       Config.recruit_notify_email(없으면 속성 APPLICANT_NOTIFY_EMAIL → NOTIFY_EMAIL)로 메일.
 *       속성 LAST_APPLICANT_ID로 중복 발송을 막는다. DIGEST_MODE=TRUE면 건수만 보낸다.
 *
 * 스크립트 속성: SHEET_ID, NOTIFY_EMAIL, APPLICANT_NOTIFY_EMAIL(선택), APPLICANTS_URL(없으면 ADMIN_URL에서 만든다)
 */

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

/**
 * HI-HIGH 모집 소식 알림 메일 (FN-P15 사전 알림)
 * 데이터: 시트 RecruitAlerts 탭 (데이터정의서 2.9) · Config 탭(recruit_on · recruit_term · recruit_period · recruit_text · recruit_next_notice)
 *
 * 쓰는 법
 *  - sendRecruitAlerts()         : 지금 바로 status=active 전원에게 접수 안내 메일을 보내고 status=sent로 바꾼다 (모집을 연 뒤 1회)
 *  - installRecruitAlertTrigger(): 1시간마다 Config를 보고, recruit_on=TRUE가 되면 그 기수에 1번만 자동 발송
 *  - sendTestMail()              : NOTIFY_EMAIL(또는 본인)에게 본문 미리 보기 1통
 *
 * 스크립트 속성: SHEET_ID(필수), SITE_URL(예 https://hihigh.vercel.app), NOTIFY_EMAIL(선택, 발송 결과 보고)
 * 주의: MailApp 하루 발송 한도(개인 계정 100통 · Workspace 1,500통). 한도에 걸리면 남은 사람은 다음 날 다시 sendRecruitAlerts() 실행 — status가 active인 사람만 다시 보낸다.
 */

const RECRUIT_TAB = 'RecruitAlerts';
const CONFIG_TAB = 'Config';
const RA_TZ = 'Asia/Seoul';

// ───────────────────────── 진입점 ─────────────────────────

/** 지금 바로 발송 (운영진이 모집을 연 뒤 실행) */
function sendRecruitAlerts() {
  const result = sendRecruitAlerts_({ force: true });
  console.log(result.message);
  return result;
}

/** 1시간마다 확인해서 모집이 열리면 자동 발송 (1회 설치) */
function installRecruitAlertTrigger() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'checkRecruitOpen_')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkRecruitOpen_').timeBased().everyHours(1).create();
  console.log('모집 알림 트리거 설치 완료 (1시간마다)');
}

/** 시간 트리거: recruit_on=TRUE이고 이 기수에 아직 안 보냈으면 발송 */
function checkRecruitOpen_() {
  const result = sendRecruitAlerts_({ force: false });
  if (result.sent > 0 || result.failed > 0) console.log(result.message);
}

/** 본문 미리 보기 1통 */
function sendTestMail() {
  const config = readConfig_();
  const to = raProps_().getProperty('NOTIFY_EMAIL') || Session.getActiveUser().getEmail();
  const mail = buildMail_(config);
  MailApp.sendEmail({ to: to, subject: '[테스트] ' + mail.subject, body: mail.body });
  console.log('테스트 메일 발송: ' + to);
}

// ───────────────────────── 발송 ─────────────────────────

function sendRecruitAlerts_(opts) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30 * 1000);
  try {
    const config = readConfig_();
    const term = String(config.recruit_term || '').trim();
    const props = raProps_();
    if (!opts.force) {
      if (!config.recruit_on) return { sent: 0, failed: 0, message: '모집이 열려 있지 않아 보내지 않았어요' };
      if (props.getProperty('RECRUIT_ALERT_SENT_TERM') === term) return { sent: 0, failed: 0, message: term + '기 안내는 이미 보냈어요' };
    }
    const sheet = SpreadsheetApp.openById(raProp_('SHEET_ID')).getSheetByName(RECRUIT_TAB);
    if (!sheet) throw new Error('탭이 없습니다: ' + RECRUIT_TAB);
    const idx = raHeaderIndex_(sheet, ['email', 'status']);
    const last = sheet.getLastRow();
    if (last < 2) return { sent: 0, failed: 0, message: '알림 신청자가 없어요' };

    const width = sheet.getLastColumn();
    const values = sheet.getRange(2, 1, last - 1, width).getValues();
    const mail = buildMail_(config);
    const now = Utilities.formatDate(new Date(), RA_TZ, 'yyyy-MM-dd HH:mm');
    const seen = {};
    let sent = 0;
    let failed = 0;

    values.forEach((row, i) => {
      const email = String(row[idx.email] || '').trim().toLowerCase();
      const status = String(row[idx.status] || '').trim().toLowerCase();
      if (!email || status !== 'active' || seen[email]) return;
      seen[email] = true;
      try {
        if (MailApp.getRemainingDailyQuota() <= 0) throw new Error('오늘 메일 한도 소진');
        MailApp.sendEmail({ to: email, subject: mail.subject, body: mail.body, name: 'HI-HIGH' });
        sheet.getRange(i + 2, idx.status + 1).setValue('sent');
        if (idx.note != null) sheet.getRange(i + 2, idx.note + 1).setValue('발송 ' + now + (term ? ' (' + term + '기)' : ''));
        sent += 1;
      } catch (err) {
        failed += 1;
        console.error('발송 실패', email, String(err));
      }
    });

    if (sent > 0 && failed === 0 && term) props.setProperty('RECRUIT_ALERT_SENT_TERM', term);
    const message = '모집 알림 발송: ' + sent + '건 성공, ' + failed + '건 실패' + (failed ? ' (실패분은 status=active로 남아 다음 실행 때 다시 보냄)' : '');
    report_(message);
    return { sent: sent, failed: failed, message: message };
  } finally {
    lock.releaseLock();
  }
}

/** 메일 제목 · 본문: 기수 · 접수 기간 · 안내문 첫 문단 · 지원 방법 · 모집 페이지 링크 · 수신 거부 안내 */
function buildMail_(config) {
  const term = String(config.recruit_term || '').trim();
  const period = String(config.recruit_period || '').trim();
  const site = (raProps_().getProperty('SITE_URL') || 'https://hihigh.vercel.app').replace(/\/$/, '');
  const intro = String(config.recruit_text || '').trim().split(/\n\s*\n/)[0] || '';
  const contact = String(config.contact_email || '').trim();
  const lines = [
    '안녕하세요, HI-HIGH 모집 소식 알림을 신청해 주셔서 감사합니다.',
    '',
    (term ? term + '기 ' : '') + '신입 부원 지원서 접수가 열렸어요.',
    period ? '접수 기간: ' + period : '접수 기간: 모집 페이지에서 확인해 주세요',
    '',
  ];
  if (intro) lines.push(intro, '');
  lines.push(
    '지원 방법',
    '1. 모집 페이지에서 지원서 양식을 내려받아요: ' + site + '/recruit',
    '2. 작성해서 파일(pdf · docx · hwp, 10MB 이하)로 저장해요.',
    '3. 같은 페이지의 [작성한 지원서 제출하기]로 올려요 (구글 로그인 필요).',
    '',
    '이 메일은 모집 페이지에서 직접 신청한 분께 한 번만 보내며, 모집이 끝나면 이메일을 삭제합니다.',
    '더 받고 싶지 않으면 이 메일에 "수신 거부"라고 답장해 주세요.',
  );
  if (contact) lines.push('문의: ' + contact);
  return { subject: '[HI-HIGH] ' + (term ? term + '기 ' : '') + '지원서 접수가 시작됐어요' + (period ? ' (' + period + ')' : ''), body: lines.join('\n') };
}

// ───────────────────────── 시트 · 유틸 ─────────────────────────

/** Config 탭(key · value) → 객체 */
function readConfig_() {
  const sheet = SpreadsheetApp.openById(raProp_('SHEET_ID')).getSheetByName(CONFIG_TAB);
  if (!sheet) throw new Error('탭이 없습니다: ' + CONFIG_TAB);
  const idx = raHeaderIndex_(sheet, ['key', 'value']);
  const last = sheet.getLastRow();
  const out = {};
  if (last < 2) return out;
  sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).getValues().forEach((row) => {
    const key = String(row[idx.key] || '').trim();
    if (key) out[key] = row[idx.value];
  });
  out.recruit_on = String(out.recruit_on || '').trim().toUpperCase() === 'TRUE';
  return out;
}

function raHeaderIndex_(sheet, required) {
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((h) => String(h).trim());
  const idx = {};
  header.forEach((h, i) => {
    if (h) idx[h] = i;
  });
  required.forEach((k) => {
    if (!(k in idx)) throw new Error(sheet.getName() + ' 헤더에 열이 없습니다: ' + k);
  });
  return idx;
}

function report_(message) {
  const to = raProps_().getProperty('NOTIFY_EMAIL');
  if (!to) return;
  try {
    MailApp.sendEmail(to, '[HI-HIGH] ' + message, message + '\n\n시트 RecruitAlerts 탭에서 status를 확인하세요.');
  } catch (err) {
    console.error('보고 메일 실패', String(err));
  }
}

function raProps_() {
  return PropertiesService.getScriptProperties();
}

function raProp_(key) {
  const v = raProps_().getProperty(key);
  if (!v) throw new Error('스크립트 속성이 없습니다: ' + key);
  return v;
}

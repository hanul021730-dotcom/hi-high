/**
 * 사이트 운영진 화면 → 드라이브 저장 창구 (FN-A12)
 * 사이트 서버(서비스 계정)는 드라이브 뷰어라서, 활동 폴더 · 사진 쓰기는 공용 계정으로 실행되는 이 웹 앱이 맡는다.
 *
 * 배포: 배포 → 새 배포 → 유형 "웹 앱" → 실행 계정 "나(공용 계정)" · 액세스 "모든 사용자"
 *       → 웹 앱 URL을 Vercel APPS_SCRIPT_UPLOAD_URL에 넣는다.
 * 스크립트 속성: SITE_UPLOAD_SECRET (24자 이상 무작위, Vercel APPS_SCRIPT_UPLOAD_SECRET과 같은 값)
 *               FOLDER_ARCHIVE (BL-86) — 「하이하이 활동 아카이브」 폴더 id 하나. 사이트에서 만드는 활동 폴더는 모두
 *                 아카이브 / {현재 기수}기 / 홍보부 아래에 둔다(기수는 사이트가 Config current_term을 보낸다. 폴더가 없으면 만든다).
 *                 기수가 바뀌어도 속성은 그대로다. 이 웹 앱을 실행하는 공용 계정이 아카이브의 편집자여야 한다.
 *               FOLDER_PROMO · FOLDER_CULTURE · FOLDER_VOLUNTEER · FOLDER_COMMON — FOLDER_ARCHIVE가 없을 때만 쓰는 예전 방식
 *                 (부서별 폴더. 테스트 프로젝트용). Code.gs(활동 제출 폼)는 계속 이 4개를 읽는다.
 * 비밀값이 맞지 않는 요청은 아무것도 하지 않는다. 쓰기는 아카이브의 기수 · 부서 폴더(또는 예전 부서 폴더) 아래의 활동 폴더 안으로만 한다.
 * 지원서(FN-P15a): 사이트가 S3에 받은 지원서를 드라이브 지원서 폴더의 `{기수}기/`로 복사한다(saveApplication). 30일 삭제 때 그 폴더를 휴지통으로(trashRecruitTerm).
 *   선택 속성 RECRUIT_FOLDER_ID: 넣으면 그 폴더로만 복사한다(사이트 설정의 폴더와 다르면 거절).
 * 이 파일은 Code.gs에 기대지 않는다(Code.gs가 예전 버전이어도 동작). 이름은 모두 site 접두로 겹치지 않게.
 */

const SITE_UPLOAD_MAX_BYTES = 1000000;
const SITE_DEPT_FOLDER_PROP = {
  홍보부: 'FOLDER_PROMO',
  문화부: 'FOLDER_CULTURE',
  봉사부: 'FOLDER_VOLUNTEER',
  공통: 'FOLDER_COMMON',
};

/** BL-86: 아카이브 폴더 하나만 알면 된다. 사이트에서 만드는 활동 폴더는 아카이브 / {기수}기 / 홍보부 아래로 간다. */
const SITE_ARCHIVE_PROP = 'FOLDER_ARCHIVE';
const SITE_ARCHIVE_DEPT_NAME = '홍보부';

function doPost(e) {
  let req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return siteReply_({ ok: false, code: 'BAD_REQUEST', message: '요청을 읽지 못했어요.' });
  }
  const secret = siteProps_().getProperty('SITE_UPLOAD_SECRET');
  if (!secret || secret.length < 24 || req.secret !== secret) {
    return siteReply_({ ok: false, code: 'UNAUTHORIZED', message: '사진 저장 창구의 비밀값이 맞지 않아요.' });
  }
  try {
    switch (req.action) {
      case 'createFolder':
        return siteReply_(siteCreateFolder_(req));
      case 'uploadPhoto':
        return siteReply_(siteUploadPhoto_(req));
      case 'importInstagramCover':
        return siteReply_(siteImportInstagramCover_(req));
      case 'trashPhoto':
        return siteReply_(siteTrashPhoto_(req));
      case 'moveFolder':
        return siteReply_(siteMoveFolder_(req));
      case 'saveApplication':
        return siteReply_(siteSaveApplication_(req));
      case 'trashRecruitTerm':
        return siteReply_(siteTrashRecruitTerm_(req));
      default:
        return siteReply_({ ok: false, code: 'BAD_REQUEST', message: '알 수 없는 요청이에요: ' + req.action });
    }
  } catch (err) {
    console.error('[SiteUpload] ' + req.action + ' 실패: ' + (err && err.stack ? err.stack : err));
    return siteReply_({ ok: false, code: 'UPSTREAM', message: '드라이브 작업에 실패했어요: ' + (err && err.message ? err.message : err) });
  }
}

/** 브라우저로 주소를 열면 연결 상태만 알려 준다(비밀값 없이 아무 작업도 하지 않음). */
function doGet() {
  // 토큰 값은 절대 내보내지 않는다. 연결 여부만.
  return siteReply_({ ok: true, service: 'hihigh-site-upload', instagramApi: Boolean(siteProps_().getProperty('IG_ACCESS_TOKEN')) });
}

// ───────────────────────── 1회 설치 ─────────────────────────

/**
 * 1회 실행(편집기에서 함수 선택 → 실행): 공용 계정 "내 드라이브"에 사이트 사진 폴더를 만들고 FOLDER_* 속성을 채운다.
 * 아카이브가 공유 문서함이라 폴더를 만들 수 없을 때 쓴다. 예전 활동은 기존 폴더 그대로, 새 활동만 여기 저장된다.
 *
 * 선택 속성: SITE_ROOT_NAME (기본 "HI-HIGH 사이트 사진 (dev)" — 운영 프로젝트에서는 "HI-HIGH 사이트 사진"으로 바꿔서 실행)
 *           SITE_SA_EMAIL  (사이트 서비스 계정 이메일. 있으면 폴더를 뷰어로 자동 공유)
 * 이미 값이 있는 FOLDER_* 속성은 덮어쓰지 않는다(폼 처리에 쓰는 값을 지키기 위해). 바꾸려면 속성을 지우고 다시 실행.
 */
function siteSetupFolders() {
  const props = siteProps_();
  const rootName = props.getProperty('SITE_ROOT_NAME') || 'HI-HIGH 사이트 사진 (dev)';
  const myDrive = DriveApp.getRootFolder();
  const found = myDrive.getFoldersByName(rootName);
  const root = found.hasNext() ? found.next() : myDrive.createFolder(rootName);
  const lines = ['루트 폴더: ' + rootName + ' (' + root.getId() + ')'];

  Object.keys(SITE_DEPT_FOLDER_PROP).forEach((dept) => {
    const key = SITE_DEPT_FOLDER_PROP[dept];
    const existing = props.getProperty(key);
    if (existing) {
      lines.push(key + ' 이미 있음 → 그대로 둠 (' + existing + ')');
      return;
    }
    const sub = root.getFoldersByName(dept);
    const folder = sub.hasNext() ? sub.next() : root.createFolder(dept);
    props.setProperty(key, folder.getId());
    lines.push(key + ' = ' + dept + ' (' + folder.getId() + ')');
  });

  const sa = props.getProperty('SITE_SA_EMAIL');
  if (sa) {
    try {
      root.addViewer(sa);
      lines.push('서비스 계정 뷰어 공유: ' + sa);
    } catch (err) {
      lines.push('⚠ 서비스 계정 공유 실패 — 드라이브에서 "' + rootName + '" 폴더를 ' + sa + ' 에게 뷰어로 직접 공유해 주세요. (' + err + ')');
    }
  } else {
    lines.push('⚠ SITE_SA_EMAIL 속성이 없어 공유는 건너뜀 — 드라이브에서 "' + rootName + '" 폴더를 사이트 서비스 계정에 뷰어로 공유해 주세요.');
  }
  console.log(lines.join('\n'));
  return lines;
}

// ───────────────────────── 작업 ─────────────────────────

function siteCreateFolder_(req) {
  const date = String(req.date || '');
  const title = String(req.title || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) return { ok: false, code: 'BAD_REQUEST', message: '날짜 · 제목이 필요해요.' };
  if (!SITE_DEPT_FOLDER_PROP[req.dept]) return { ok: false, code: 'BAD_REQUEST', message: '부서를 확인해 주세요.' };
  const folder = siteGetOrCreateFolder_(req.dept, date, title.slice(0, 60), req.term);
  return { ok: true, folderId: folder.getId(), folderUrl: folder.getUrl() };
}

function siteUploadPhoto_(req) {
  const folder = siteActivityFolder_(req.folderId);
  const mime = String(req.mimeType || '');
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(mime) < 0) return { ok: false, code: 'BAD_REQUEST', message: 'JPG · PNG · WEBP만 저장해요.' };
  const bytes = Utilities.base64Decode(String(req.data || ''));
  if (!bytes.length || bytes.length > SITE_UPLOAD_MAX_BYTES) return { ok: false, code: 'BAD_REQUEST', message: '사진 크기를 확인해 주세요.' };
  const name = siteSafeName_(req.name) || 'photo.jpg';
  const file = folder.createFile(Utilities.newBlob(bytes, mime, name));
  return { ok: true, fileId: file.getId(), name: file.getName() };
}

/**
 * 인스타그램 게시물의 사진을 모두(장수 제한 없음, offset부터 limit장씩 나눠서) 자르지 않은 원본 비율로 저장한다. 첫 장이 대표 사진.
 * 1) 공개 임베드 페이지의 게시물 데이터(contextJSON → 여러 장 목록) → 2) 임베드 이미지 1장 → 3) og:image 순서로 시도.
 * 이름: 000_instagram.jpg, 001_instagram.jpg … (이름순 = 게시물 순서, 사이트에서 올린 01_… 사진보다 앞)
 */
function siteImportInstagramCover_(req) {
  const folder = siteActivityFolder_(req.folderId);
  const m = /^https:\/\/www\.instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)\/$/.exec(siteNormalizeInstagram_(req.instagramUrl));
  if (!m) return { ok: false, code: 'BAD_REQUEST', message: '인스타그램 게시물 주소가 아니에요.' };
  const base = 'https://www.instagram.com/' + m[1] + '/' + m[2] + '/';
  // 사이트가 묶음(offset부터 limit장)으로 나눠 부른다. 요청 하나가 오래 걸리지 않게.
  const offset = Math.max(0, parseInt(req.offset, 10) || 0);
  const limit = Math.max(1, Math.min(20, parseInt(req.limit, 10) || 5));

  // 같은 게시물을 묶음마다 다시 찾지 않도록 10분 동안 사진 주소 목록을 기억한다.
  const cache = CacheService.getScriptCache();
  const cacheKey = 'ig:' + m[2];
  let urls = [];
  let apiNote = '';
  const cached = offset > 0 ? cache.get(cacheKey) : null;
  if (cached) urls = JSON.parse(cached);
  if (!urls.length) {
    // 1순위: 공식 API(IG_ACCESS_TOKEN이 있을 때) — 서버에서도 막히지 않는다. 동아리 계정 게시물만 찾을 수 있다.
    const api = siteInstagramApiImages_(m[2]);
    urls = api.urls;
    apiNote = api.note;
  }
  if (!urls.length) urls = siteInstagramImages_(base);
  if (!urls.length) {
    const og = siteInstagramOgImage_(base);
    if (og) urls = [og];
  }
  if (!urls.length) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: apiNote || '인스타그램에서 사진을 찾지 못했어요(구글 서버에서는 로그인이 필요하다고 막혔어요. 공식 API 토큰을 연결하면 가져올 수 있어요).',
    };
  }
  cache.put(cacheKey, JSON.stringify(urls), 600);

  // 첫 묶음일 때만: 예전에 가져온 인스타 사진은 휴지통으로(다시 가져올 때 쌓이지 않게)
  if (offset === 0) {
    const all = folder.getFiles();
    while (all.hasNext()) {
      const f = all.next();
      if (/^\d{3}_instagram\.jpg$/.test(f.getName())) f.setTrashed(true);
    }
  }

  const files = [];
  urls.slice(offset, offset + limit).forEach((url, j) => {
    const i = offset + j;
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    const headers = res.getHeaders();
    const type = String(headers['Content-Type'] || headers['content-type'] || '');
    if (res.getResponseCode() !== 200 || type.indexOf('image/') !== 0) return;
    const name = ('00' + i).slice(-3) + '_instagram.jpg';
    const file = folder.createFile(res.getBlob().setName(name));
    files.push({ fileId: file.getId(), name: name });
  });
  if (!files.length && offset < urls.length) return { ok: false, code: 'UPSTREAM', message: '인스타그램 사진을 내려받지 못했어요.' };
  const first = files[0] || { fileId: '', name: '' };
  return { ok: true, fileId: first.fileId, name: first.name, files: files, total: urls.length };
}

// ───────────────────────── 공식 Instagram API ─────────────────────────
// 스크립트 속성
//   IG_ACCESS_TOKEN : Meta 개발자 앱에서 받은 토큰(채팅 · 레포에 올리지 않는다)
//   IG_USER_ID      : (통합 로그인 · 시스템 사용자 토큰일 때) 동아리 인스타 계정 ID 숫자
// 두 종류를 모두 지원한다.
//   ① 통합 로그인(Unified login) 시스템 사용자 토큰 — 만료 없음, graph.facebook.com/{IG_USER_ID}  ← 새 앱은 이 방식
//   ② Instagram 로그인 토큰 — 60일, graph.instagram.com/me, siteInstallTokenRefresh로 매주 갱신

const SITE_IG_API = 'https://graph.instagram.com';
const SITE_FB_API = 'https://graph.facebook.com/v25.0';

/** 어느 주소로 부를지: IG_USER_ID가 있으면 ①, 없으면 ②. */
function siteIgTarget_() {
  const props = siteProps_();
  const token = props.getProperty('IG_ACCESS_TOKEN');
  const igUser = props.getProperty('IG_USER_ID');
  if (!token) return null;
  return igUser
    ? { token: token, host: SITE_FB_API, account: SITE_FB_API + '/' + encodeURIComponent(igUser), kind: 'system' }
    : { token: token, host: SITE_IG_API, account: SITE_IG_API + '/me', kind: 'instagram' };
}

/** 동아리 계정 게시물 중 shortcode가 같은 것의 사진 주소 목록(게시물 순서). 토큰이 없거나 못 찾으면 urls 비어 있음 + note. */
function siteInstagramApiImages_(shortcode) {
  const t = siteIgTarget_();
  if (!t) return { urls: [], note: '' };
  const auth = '&access_token=' + encodeURIComponent(t.token);
  let url = t.account + '/media?fields=id,permalink,media_type,media_url,thumbnail_url&limit=50' + auth;
  for (let page = 0; page < 40 && url; page += 1) {
    const data = siteIgGet_(url);
    if (data.error) return { urls: [], note: siteIgErrorNote_(data.error) };
    const hit = (data.data || []).filter((item) => siteShortcodeOf_(item.permalink) === shortcode)[0];
    if (hit) {
      if (hit.media_type !== 'CAROUSEL_ALBUM') return { urls: [siteIgMediaImage_(hit)].filter(Boolean), note: '' };
      const kids = siteIgGet_(t.host + '/' + hit.id + '/children?fields=id,media_type,media_url,thumbnail_url' + auth);
      if (kids.error) return { urls: [], note: siteIgErrorNote_(kids.error) };
      return { urls: (kids.data || []).map(siteIgMediaImage_).filter(Boolean), note: '' };
    }
    url = data.paging && data.paging.next;
  }
  return { urls: [], note: '연결된 동아리 인스타 계정에서 이 게시물을 찾지 못했어요(다른 계정 게시물은 공식 API로 가져올 수 없어요).' };
}

function siteIgGet_(url) {
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  try {
    return JSON.parse(res.getContentText());
  } catch (err) {
    return { error: { message: 'HTTP ' + res.getResponseCode() } };
  }
}

/** 영상은 표지 이미지, 사진은 원본 이미지. */
function siteIgMediaImage_(item) {
  return item.media_type === 'VIDEO' ? item.thumbnail_url || '' : item.media_url || '';
}

function siteShortcodeOf_(permalink) {
  const m = /instagram\.com\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/.exec(String(permalink || ''));
  return m ? m[1] : '';
}

function siteIgErrorNote_(error) {
  console.warn('[SiteUpload] Instagram API 오류: ' + JSON.stringify(error));
  if (error.code === 190) return '인스타 공식 API 토큰이 만료됐거나 잘못됐어요. Meta 개발자 앱에서 토큰을 다시 만들어 IG_ACCESS_TOKEN에 넣어 주세요.';
  return '인스타 공식 API 요청이 실패했어요(' + (error.message || error.code || '오류') + ').';
}

/** ② Instagram 로그인 토큰만 갱신(60일 → 새 60일). 통합 로그인 시스템 사용자 토큰은 만료가 없어 건너뛴다. */
function siteRefreshInstagramToken() {
  const t = siteIgTarget_();
  if (!t) throw new Error('IG_ACCESS_TOKEN 속성이 없어요.');
  if (t.kind === 'system') {
    console.log('통합 로그인(시스템 사용자) 토큰은 만료가 없어 갱신하지 않아요.');
    return;
  }
  const data = siteIgGet_(SITE_IG_API + '/refresh_access_token?grant_type=ig_refresh_token&access_token=' + encodeURIComponent(t.token));
  if (data.error || !data.access_token) throw new Error('토큰 갱신 실패: ' + JSON.stringify(data.error || data));
  siteProps_().setProperty('IG_ACCESS_TOKEN', data.access_token);
  siteProps_().setProperty('IG_TOKEN_REFRESHED_AT', new Date().toISOString());
  console.log('인스타 토큰 갱신 완료 · 남은 기간 약 ' + Math.round((data.expires_in || 0) / 86400) + '일');
}

/** 1회 실행(② Instagram 로그인 토큰일 때만 필요): 매주 월요일 새벽 토큰 자동 갱신 트리거. */
function siteInstallTokenRefresh() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'siteRefreshInstagramToken')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('siteRefreshInstagramToken').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).create();
  console.log('토큰 자동 갱신 트리거 설치 완료(매주 월요일 4시)');
}

/**
 * 연결 확인: 편집기에서 실행 → 로그에 연결된 계정과 최근 게시물 3개. 토큰 값은 로그에 쓰지 않는다.
 * IG_USER_ID가 없고 시스템 사용자 토큰이면, 토큰이 볼 수 있는 인스타 계정 ID 후보를 로그에 보여 준다.
 */
function siteCheckInstagramApi() {
  const t = siteIgTarget_();
  if (!t) throw new Error('IG_ACCESS_TOKEN 속성이 없어요.');
  const auth = 'access_token=' + encodeURIComponent(t.token);
  if (t.kind === 'instagram') {
    const me = siteIgGet_(SITE_IG_API + '/me?fields=user_id,username,account_type,media_count&' + auth);
    if (!me.error) {
      console.log('연결된 계정(Instagram 로그인 토큰): @' + me.username + ' · 게시물 ' + me.media_count + '개 · 60일 토큰 → siteInstallTokenRefresh 1회 실행 필요');
      return siteLogRecent_(t);
    }
    console.log('graph.instagram.com 응답: ' + siteIgErrText_(me.error) + ' → 통합 로그인(시스템 사용자) 토큰으로 보고 계정 ID를 찾아요.');
    const ids = [];
    const add = (id, how) => {
      if (id && ids.indexOf(String(id)) < 0) {
        ids.push(String(id));
        console.log('  찾음(' + how + '): ' + id);
      }
    };
    // ① 토큰 자체 정보
    const who = siteIgGet_(SITE_FB_API + '/me?fields=id,name&' + auth);
    console.log('토큰 주인: ' + (who.error ? siteIgErrText_(who.error) : (who.name || '') + ' (' + who.id + ')'));
    // ② 토큰 검사(권한 · 대상 계정)
    const debug = siteIgGet_(SITE_FB_API + '/debug_token?input_token=' + encodeURIComponent(t.token) + '&' + auth);
    if (debug.error) console.log('토큰 검사: ' + siteIgErrText_(debug.error));
    else {
      const d = debug.data || {};
      console.log('토큰 검사: 종류 ' + (d.type || '?') + ' · 만료 ' + (d.expires_at === 0 ? '없음' : d.expires_at || '?') + ' · 권한 ' + (d.scopes || []).join(', '));
      (d.granular_scopes || []).forEach((g) => (g.target_ids || []).forEach((id) => add(id, g.scope)));
    }
    // ③ 페이지에 연결된 인스타 계정(페이지 토큰 방식일 때)
    const pages = siteIgGet_(SITE_FB_API + '/me/accounts?fields=name,instagram_business_account{id,username}&' + auth);
    if (!pages.error) (pages.data || []).forEach((pg) => pg.instagram_business_account && add(pg.instagram_business_account.id, '페이지 ' + pg.name));
    // ④ 후보마다 사용자 이름 확인
    ids.forEach((id) => {
      const acc = siteIgGet_(SITE_FB_API + '/' + id + '?fields=username&' + auth);
      console.log('인스타 계정 ID 후보: ' + id + (acc.username ? ' → @' + acc.username : acc.error ? ' (' + siteIgErrText_(acc.error) + ')' : ''));
    });
    if (!ids.length) console.log('계정 ID를 자동으로 찾지 못했어요. 비즈니스 설정(business.facebook.com/settings) → 계정 → Instagram 계정 → hihigh__official에 보이는 ID 숫자(보통 1784…)를 IG_USER_ID 속성에 넣고 다시 실행해 주세요.');
    else console.log('@hihigh__official 계정의 ID를 스크립트 속성 IG_USER_ID에 넣고 이 함수를 다시 실행해 주세요.');
    return;
  }
  const acc = siteIgGet_(t.account + '?fields=username,media_count&' + auth);
  if (acc.error) throw new Error('IG_USER_ID 계정 읽기 실패: ' + siteIgErrText_(acc.error) + ' — ID가 맞는지, 토큰에 instagram_basic 권한이 있는지 확인해 주세요.');
  console.log('연결된 계정(통합 로그인 · 만료 없음): @' + acc.username + ' · 게시물 ' + acc.media_count + '개');
  siteLogRecent_(t);
}

/** 오류를 로그용 한 줄로(토큰 값은 들어 있지 않다). */
function siteIgErrText_(error) {
  return '오류 ' + (error.code || '') + (error.error_subcode ? '/' + error.error_subcode : '') + ' ' + (error.message || '');
}

function siteLogRecent_(t) {
  const media = siteIgGet_(t.account + '/media?fields=permalink,media_type&limit=3&access_token=' + encodeURIComponent(t.token));
  if (media.error) return console.log('게시물 읽기 실패: ' + siteIgErrorNote_(media.error));
  (media.data || []).forEach((item) => console.log(item.media_type + ' ' + item.permalink));
}

// ───────────────────────── 공개 페이지(토큰 없을 때 예비) ─────────────────────────

/** 임베드 페이지에서 게시물 사진 주소 목록(게시물 순서). 여러 장이면 전부, 한 장이면 1개. */
function siteInstagramImages_(base) {
  const html = siteFetchText_(base + 'embed/captioned/') || siteFetchText_(base + 'embed/');
  if (!html) return [];
  const ctx = siteParseContext_(html);
  const media = ctx && ctx.gql_data && ctx.gql_data.shortcode_media;
  const urls = [];
  if (media) {
    const edges = (media.edge_sidecar_to_children && media.edge_sidecar_to_children.edges) || [];
    edges.forEach((e) => {
      if (e && e.node && e.node.display_url) urls.push(e.node.display_url);
    });
    if (!urls.length && media.display_url) urls.push(media.display_url);
  }
  if (!urls.length) {
    const one = siteInstagramEmbedImage_(html);
    if (one) urls.push(one);
  }
  return urls.filter((u, i) => /^https:\/\//.test(u) && urls.indexOf(u) === i);
}

/** 임베드 페이지의 "contextJSON":"…" 문자열을 두 번 풀어 게시물 데이터를 얻는다. 없거나 깨지면 null. */
function siteParseContext_(html) {
  const key = '"contextJSON":"';
  const start = html.indexOf(key);
  if (start < 0) return null;
  let raw = '';
  for (let i = start + key.length; i < html.length; i += 1) {
    const c = html.charAt(i);
    if (c === '\\') {
      raw += c + html.charAt(i + 1);
      i += 1;
    } else if (c === '"') {
      break;
    } else {
      raw += c;
    }
  }
  try {
    return JSON.parse(JSON.parse('"' + raw + '"'));
  } catch (err) {
    console.warn('[SiteUpload] contextJSON 해석 실패: ' + err);
    return null;
  }
}

function siteTrashPhoto_(req) {
  const folder = siteActivityFolder_(req.folderId);
  const file = DriveApp.getFileById(String(req.fileId || ''));
  if (!siteIsChildOf_(file, folder.getId())) return { ok: false, code: 'FORBIDDEN', message: '이 활동 폴더의 사진이 아니에요.' };
  file.setTrashed(true);
  return { ok: true, fileId: file.getId() };
}

/** 부서를 바꿀 때 폴더 옮기기 — 예전 방식(FOLDER_ARCHIVE 없음)에서만 옮긴다. 아카이브 방식은 모두 홍보부 폴더라 옮길 일이 없다. */
function siteMoveFolder_(req) {
  const folder = siteActivityFolder_(req.folderId);
  if (siteProps_().getProperty(SITE_ARCHIVE_PROP)) return { ok: true, folderId: folder.getId() };
  const prop = SITE_DEPT_FOLDER_PROP[req.dept];
  if (!prop) return { ok: false, code: 'BAD_REQUEST', message: '부서를 확인해 주세요.' };
  const target = DriveApp.getFolderById(siteProp_(prop));
  if (!siteIsChildOf_(folder, target.getId())) folder.moveTo(target);
  return { ok: true, folderId: folder.getId() };
}

// ───────────────────────── 지원서 (FN-P15a · A11) ─────────────────────────

const SITE_RECRUIT_MAX_BYTES = 25 * 1024 * 1024;

/**
 * 지원서 한 건을 드라이브 지원서 폴더의 "{기수}기/"로 복사한다. 사이트가 준 5분짜리 S3 주소에서 받아 공용 계정 소유로 저장.
 * 같은 이름의 파일이 이미 있으면 다시 받지 않고 그 파일을 돌려준다(다시 눌러도 한 개). 주소 · 파일 내용은 로그에 남기지 않는다.
 */
function siteSaveApplication_(req) {
  const url = String(req.url || '');
  if (!/^https:\/\/[A-Za-z0-9.-]+\.amazonaws\.com\//.test(url)) return { ok: false, code: 'BAD_REQUEST', message: '지원서 파일 주소를 확인해 주세요.' };
  const name = siteSafeName_(req.name);
  if (!name) return { ok: false, code: 'BAD_REQUEST', message: '파일 이름이 필요해요.' };
  const folder = siteRecruitTermFolder_(req.folderId, req.term, true);
  const existing = folder.getFilesByName(name);
  if (existing.hasNext()) {
    const found = existing.next();
    return { ok: true, fileId: found.getId(), fileUrl: found.getUrl(), reused: true };
  }
  let res;
  try {
    res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  } catch (err) {
    return { ok: false, code: 'UPSTREAM', message: '지원서 파일을 받지 못했어요(연결 실패).' };
  }
  if (res.getResponseCode() !== 200) return { ok: false, code: 'UPSTREAM', message: '지원서 파일을 받지 못했어요(HTTP ' + res.getResponseCode() + ').' };
  const blob = res.getBlob().setName(name);
  const size = blob.getBytes().length;
  if (!size || size > SITE_RECRUIT_MAX_BYTES) return { ok: false, code: 'BAD_REQUEST', message: '지원서 파일 크기를 확인해 주세요.' };
  try {
    blob.setContentTypeFromExtension();
  } catch (err) {
    // hwp처럼 모르는 확장자는 그대로 둔다
  }
  const file = folder.createFile(blob);
  return { ok: true, fileId: file.getId(), fileUrl: file.getUrl(), reused: false };
}

/** 30일 삭제: 지원서 폴더의 "{기수}기/"를 통째로 휴지통으로. 없으면 아무것도 하지 않는다. */
function siteTrashRecruitTerm_(req) {
  const folder = siteRecruitTermFolder_(req.folderId, req.term, false);
  if (!folder) return { ok: true, trashed: 0 };
  let count = 0;
  const files = folder.getFiles();
  while (files.hasNext()) {
    files.next();
    count += 1;
  }
  folder.setTrashed(true);
  return { ok: true, trashed: count };
}

/** 지원서 폴더 아래 "{기수}기" 폴더. create가 false면 없을 때 null. 동시에 들어와도 폴더가 두 개 생기지 않게 잠근다. */
function siteRecruitTermFolder_(folderId, term, create) {
  const id = String(folderId || '');
  const pinned = siteProps_().getProperty('RECRUIT_FOLDER_ID');
  if (!id || (pinned && pinned !== id)) throw new Error('지원서 폴더가 설정과 달라요.');
  const safeTerm = String(term || '').replace(/[^0-9A-Za-z가-힣-]/g, '').slice(0, 10);
  if (!safeTerm) throw new Error('기수가 필요해요.');
  const root = DriveApp.getFolderById(id);
  const name = safeTerm + '기';
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const found = root.getFoldersByName(name);
    if (found.hasNext()) return found.next();
    return create ? root.createFolder(name) : null;
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────── 도우미 ─────────────────────────

/**
 * 활동 폴더만 허용한다: ① 아카이브 / {기수}기 / {부서 폴더} 바로 아래(지난 기수 · 신청 사이트가 만든 부서 폴더 포함)
 * ② 예전 부서 폴더(FOLDER_*) 바로 아래.
 */
function siteActivityFolder_(folderId) {
  const folder = DriveApp.getFolderById(String(folderId || ''));
  const archiveId = siteProps_().getProperty(SITE_ARCHIVE_PROP);
  const roots = Object.keys(SITE_DEPT_FOLDER_PROP)
    .map((dept) => siteProps_().getProperty(SITE_DEPT_FOLDER_PROP[dept]))
    .filter(Boolean);
  const parents = folder.getParents();
  while (parents.hasNext()) {
    const deptFolder = parents.next();
    if (roots.indexOf(deptFolder.getId()) >= 0) return folder;
    if (!archiveId) continue;
    const terms = deptFolder.getParents();
    while (terms.hasNext()) {
      const termFolder = terms.next();
      if (/^\d+기$/.test(termFolder.getName()) && siteIsChildOf_(termFolder, archiveId)) return folder;
    }
  }
  throw new Error('아카이브의 기수 · 부서 폴더 아래에 있는 활동 폴더가 아니에요: ' + folderId);
}

function siteProps_() {
  return PropertiesService.getScriptProperties();
}

function siteProp_(key) {
  const v = siteProps_().getProperty(key);
  if (!v) throw new Error('스크립트 속성이 없습니다: ' + key);
  return v;
}

/** 이름으로 하위 폴더를 찾고 없으면 만든다. */
function siteChildFolder_(parent, name) {
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

/**
 * 활동 폴더를 둘 곳. FOLDER_ARCHIVE가 있으면 아카이브 / {기수}기 / 홍보부(부서와 상관없이, 없으면 만든다),
 * 없으면 예전 방식대로 부서 폴더(FOLDER_*).
 */
function siteActivityParent_(dept, term) {
  const archiveId = siteProps_().getProperty(SITE_ARCHIVE_PROP);
  if (!archiveId) return DriveApp.getFolderById(siteProp_(SITE_DEPT_FOLDER_PROP[dept] || 'FOLDER_COMMON'));
  const n = Number(term);
  if (!(n >= 1 && n <= 999 && Math.floor(n) === n)) throw new Error('현재 기수를 알 수 없어요. 사이트 설정에서 현재 기수를 넣어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return siteChildFolder_(siteChildFolder_(DriveApp.getFolderById(archiveId), n + '기'), SITE_ARCHIVE_DEPT_NAME);
  } finally {
    lock.releaseLock();
  }
}

/** "YYYY-MM-DD 활동명" 폴더. 같은 이름이 있으면 재사용(Code.gs 폼 처리와 같은 규칙) */
function siteGetOrCreateFolder_(dept, date, title, term) {
  const parent = siteActivityParent_(dept, term);
  const name = (date + ' ' + title).replace(/[\/\\:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

/** 인스타그램 게시물 · 릴스 주소만(추적 파라미터 제거), 아니면 '' — 사이트 normalizeInstagramUrl과 같은 규칙 */
function siteNormalizeInstagram_(value) {
  const m = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/.exec(String(value || '').trim());
  return m ? 'https://www.instagram.com/' + m[1] + '/' + m[2] + '/' : '';
}

function siteIsChildOf_(item, parentId) {
  const parents = item.getParents();
  while (parents.hasNext()) {
    if (parents.next().getId() === parentId) return true;
  }
  return false;
}

function siteInstagramEmbedImage_(html) {
  const tag = /<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]*>/i.exec(html);
  if (!tag) return '';
  const srcset = /srcset="([^"]+)"/i.exec(tag[0]);
  if (srcset) {
    // 가장 큰 너비를 고른다: "url 640w, url 1080w"
    const best = siteDecodeHtml_(srcset[1])
      .split(',')
      .map((part) => part.trim().split(/\s+/))
      .filter((p) => p[0])
      .sort((a, b) => parseInt(b[1] || '0', 10) - parseInt(a[1] || '0', 10))[0];
    if (best) return best[0];
  }
  const src = /src="([^"]+)"/i.exec(tag[0]);
  return src ? siteDecodeHtml_(src[1]) : '';
}

function siteInstagramOgImage_(url) {
  const html = siteFetchText_(url);
  if (!html) return '';
  const og = /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i.exec(html) || /<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i.exec(html);
  return og ? siteDecodeHtml_(og[1]) : '';
}

function siteFetchText_(url) {
  try {
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    return res.getResponseCode() === 200 ? res.getContentText() : '';
  } catch (err) {
    console.warn('[SiteUpload] fetch 실패 ' + url + ': ' + err);
    return '';
  }
}

function siteDecodeHtml_(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&#x2F;/gi, '/').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
}

function siteSafeName_(name) {
  return String(name || '')
    .replace(/[\\/:*?"<>|#%{}~&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function siteReply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

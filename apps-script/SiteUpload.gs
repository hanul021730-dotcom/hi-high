/**
 * 사이트 운영진 화면 → 드라이브 저장 창구 (FN-A11)
 * 사이트 서버(서비스 계정)는 드라이브 뷰어라서, 활동 폴더 · 사진 쓰기는 공용 계정으로 실행되는 이 웹 앱이 맡는다.
 *
 * 배포: 배포 → 새 배포 → 유형 "웹 앱" → 실행 계정 "나(공용 계정)" · 액세스 "모든 사용자"
 *       → 웹 앱 URL을 Vercel APPS_SCRIPT_UPLOAD_URL에 넣는다.
 * 스크립트 속성: SITE_UPLOAD_SECRET (24자 이상 무작위, Vercel APPS_SCRIPT_UPLOAD_SECRET과 같은 값)
 *               FOLDER_PROMO · FOLDER_CULTURE · FOLDER_VOLUNTEER · FOLDER_COMMON (Code.gs와 같은 값)
 * 비밀값이 맞지 않는 요청은 아무것도 하지 않는다. 쓰기는 부서 폴더 아래의 활동 폴더 안으로만 한다.
 */

const UPLOAD_MAX_BYTES = 1000000;
const INSTAGRAM_COVER_NAME = '000_instagram.jpg';

function doPost(e) {
  let req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return reply_({ ok: false, code: 'BAD_REQUEST', message: '요청을 읽지 못했어요.' });
  }
  const secret = props_().getProperty('SITE_UPLOAD_SECRET');
  if (!secret || secret.length < 24 || req.secret !== secret) {
    return reply_({ ok: false, code: 'UNAUTHORIZED', message: '사진 저장 창구의 비밀값이 맞지 않아요.' });
  }
  try {
    switch (req.action) {
      case 'createFolder':
        return reply_(siteCreateFolder_(req));
      case 'uploadPhoto':
        return reply_(siteUploadPhoto_(req));
      case 'importInstagramCover':
        return reply_(siteImportInstagramCover_(req));
      case 'trashPhoto':
        return reply_(siteTrashPhoto_(req));
      case 'moveFolder':
        return reply_(siteMoveFolder_(req));
      default:
        return reply_({ ok: false, code: 'BAD_REQUEST', message: '알 수 없는 요청이에요: ' + req.action });
    }
  } catch (err) {
    console.error('[SiteUpload] ' + req.action + ' 실패: ' + (err && err.stack ? err.stack : err));
    return reply_({ ok: false, code: 'UPSTREAM', message: '드라이브 작업에 실패했어요: ' + (err && err.message ? err.message : err) });
  }
}

/** 브라우저로 주소를 열면 연결 상태만 알려 준다(비밀값 없이 아무 작업도 하지 않음). */
function doGet() {
  return reply_({ ok: true, service: 'hihigh-site-upload' });
}

// ───────────────────────── 작업 ─────────────────────────

function siteCreateFolder_(req) {
  const date = String(req.date || '');
  const title = String(req.title || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) return { ok: false, code: 'BAD_REQUEST', message: '날짜 · 제목이 필요해요.' };
  if (!DEPT_FOLDER_PROP[req.dept]) return { ok: false, code: 'BAD_REQUEST', message: '부서를 확인해 주세요.' };
  const folder = getOrCreateActivityFolder_(req.dept, date, title.slice(0, 60));
  return { ok: true, folderId: folder.getId(), folderUrl: folder.getUrl() };
}

function siteUploadPhoto_(req) {
  const folder = activityFolder_(req.folderId);
  const mime = String(req.mimeType || '');
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(mime) < 0) return { ok: false, code: 'BAD_REQUEST', message: 'JPG · PNG · WEBP만 저장해요.' };
  const bytes = Utilities.base64Decode(String(req.data || ''));
  if (!bytes.length || bytes.length > UPLOAD_MAX_BYTES) return { ok: false, code: 'BAD_REQUEST', message: '사진 크기를 확인해 주세요.' };
  const name = safeName_(req.name) || 'photo.jpg';
  const file = folder.createFile(Utilities.newBlob(bytes, mime, name));
  return { ok: true, fileId: file.getId(), name: file.getName() };
}

/**
 * 인스타그램 게시물의 첫 이미지를 자르지 않은 원본 비율로 저장한다.
 * 1) 공개 임베드 페이지(/embed/)의 이미지 → 2) 게시물 페이지의 og:image 순서로 시도. 둘 다 없으면 실패를 돌려준다.
 */
function siteImportInstagramCover_(req) {
  const folder = activityFolder_(req.folderId);
  const m = /^https:\/\/www\.instagram\.com\/(p|reel)\/([A-Za-z0-9_-]+)\/$/.exec(normalizeInstagram_(req.instagramUrl));
  if (!m) return { ok: false, code: 'BAD_REQUEST', message: '인스타그램 게시물 주소가 아니에요.' };
  const base = 'https://www.instagram.com/' + m[1] + '/' + m[2] + '/';

  const imageUrl = instagramEmbedImage_(base + 'embed/') || instagramOgImage_(base);
  if (!imageUrl) return { ok: false, code: 'NOT_FOUND', message: '인스타그램에서 썸네일을 찾지 못했어요(비공개 · 로그인 필요 게시물일 수 있어요).' };

  const res = UrlFetchApp.fetch(imageUrl, { muteHttpExceptions: true, followRedirects: true });
  const type = String(res.getHeaders()['Content-Type'] || res.getHeaders()['content-type'] || '');
  if (res.getResponseCode() !== 200 || type.indexOf('image/') !== 0) {
    return { ok: false, code: 'UPSTREAM', message: '인스타그램 이미지를 내려받지 못했어요.' };
  }
  // 예전에 가져온 썸네일은 휴지통으로(같은 이름이 쌓이지 않게)
  const old = folder.getFilesByName(INSTAGRAM_COVER_NAME);
  while (old.hasNext()) old.next().setTrashed(true);
  const file = folder.createFile(res.getBlob().setName(INSTAGRAM_COVER_NAME));
  return { ok: true, fileId: file.getId(), name: file.getName() };
}

function siteTrashPhoto_(req) {
  const folder = activityFolder_(req.folderId);
  const file = DriveApp.getFileById(String(req.fileId || ''));
  if (!isChildOf_(file, folder.getId())) return { ok: false, code: 'FORBIDDEN', message: '이 활동 폴더의 사진이 아니에요.' };
  file.setTrashed(true);
  return { ok: true, fileId: file.getId() };
}

function siteMoveFolder_(req) {
  const folder = activityFolder_(req.folderId);
  const prop = DEPT_FOLDER_PROP[req.dept];
  if (!prop) return { ok: false, code: 'BAD_REQUEST', message: '부서를 확인해 주세요.' };
  const target = DriveApp.getFolderById(prop_(prop));
  if (!isChildOf_(folder, target.getId())) folder.moveTo(target);
  return { ok: true, folderId: folder.getId() };
}

// ───────────────────────── 도우미 ─────────────────────────

/** 부서 폴더(FOLDER_*) 바로 아래의 활동 폴더만 허용한다. */
function activityFolder_(folderId) {
  const folder = DriveApp.getFolderById(String(folderId || ''));
  const roots = Object.keys(DEPT_FOLDER_PROP)
    .map((dept) => props_().getProperty(DEPT_FOLDER_PROP[dept]))
    .filter(Boolean);
  const parents = folder.getParents();
  while (parents.hasNext()) {
    if (roots.indexOf(parents.next().getId()) >= 0) return folder;
  }
  throw new Error('부서 폴더 아래의 활동 폴더가 아니에요: ' + folderId);
}

function isChildOf_(item, parentId) {
  const parents = item.getParents();
  while (parents.hasNext()) {
    if (parents.next().getId() === parentId) return true;
  }
  return false;
}

function instagramEmbedImage_(url) {
  const html = fetchText_(url);
  if (!html) return '';
  const tag = /<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]*>/i.exec(html);
  if (!tag) return '';
  const srcset = /srcset="([^"]+)"/i.exec(tag[0]);
  if (srcset) {
    // 가장 큰 너비를 고른다: "url 640w, url 1080w"
    const best = decodeHtml_(srcset[1])
      .split(',')
      .map((part) => part.trim().split(/\s+/))
      .filter((p) => p[0])
      .sort((a, b) => parseInt(b[1] || '0', 10) - parseInt(a[1] || '0', 10))[0];
    if (best) return best[0];
  }
  const src = /src="([^"]+)"/i.exec(tag[0]);
  return src ? decodeHtml_(src[1]) : '';
}

function instagramOgImage_(url) {
  const html = fetchText_(url);
  if (!html) return '';
  const og = /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i.exec(html) || /<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i.exec(html);
  return og ? decodeHtml_(og[1]) : '';
}

function fetchText_(url) {
  try {
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    return res.getResponseCode() === 200 ? res.getContentText() : '';
  } catch (err) {
    console.warn('[SiteUpload] fetch 실패 ' + url + ': ' + err);
    return '';
  }
}

function decodeHtml_(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&#x2F;/gi, '/').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
}

function safeName_(name) {
  return String(name || '')
    .replace(/[\\/:*?"<>|#%{}~&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

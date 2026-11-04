/**
 * 사이트 운영진 화면 → 드라이브 저장 창구 (FN-A11)
 * 사이트 서버(서비스 계정)는 드라이브 뷰어라서, 활동 폴더 · 사진 쓰기는 공용 계정으로 실행되는 이 웹 앱이 맡는다.
 *
 * 배포: 배포 → 새 배포 → 유형 "웹 앱" → 실행 계정 "나(공용 계정)" · 액세스 "모든 사용자"
 *       → 웹 앱 URL을 Vercel APPS_SCRIPT_UPLOAD_URL에 넣는다.
 * 스크립트 속성: SITE_UPLOAD_SECRET (24자 이상 무작위, Vercel APPS_SCRIPT_UPLOAD_SECRET과 같은 값)
 *               FOLDER_PROMO · FOLDER_CULTURE · FOLDER_VOLUNTEER · FOLDER_COMMON (Code.gs와 같은 값)
 * 비밀값이 맞지 않는 요청은 아무것도 하지 않는다. 쓰기는 부서 폴더 아래의 활동 폴더 안으로만 한다.
 * 이 파일은 Code.gs에 기대지 않는다(Code.gs가 예전 버전이어도 동작). 이름은 모두 site 접두로 겹치지 않게.
 */

const SITE_UPLOAD_MAX_BYTES = 1000000;
const SITE_DEPT_FOLDER_PROP = {
  홍보부: 'FOLDER_PROMO',
  문화부: 'FOLDER_CULTURE',
  봉사부: 'FOLDER_VOLUNTEER',
  공통: 'FOLDER_COMMON',
};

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
  return siteReply_({ ok: true, service: 'hihigh-site-upload' });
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
  const folder = siteGetOrCreateFolder_(req.dept, date, title.slice(0, 60));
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

  let urls = siteInstagramImages_(base);
  if (!urls.length) {
    const og = siteInstagramOgImage_(base);
    if (og) urls = [og];
  }
  if (!urls.length) return { ok: false, code: 'NOT_FOUND', message: '인스타그램에서 사진을 찾지 못했어요(비공개 · 로그인 필요 게시물일 수 있어요).' };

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

function siteMoveFolder_(req) {
  const folder = siteActivityFolder_(req.folderId);
  const prop = SITE_DEPT_FOLDER_PROP[req.dept];
  if (!prop) return { ok: false, code: 'BAD_REQUEST', message: '부서를 확인해 주세요.' };
  const target = DriveApp.getFolderById(siteProp_(prop));
  if (!siteIsChildOf_(folder, target.getId())) folder.moveTo(target);
  return { ok: true, folderId: folder.getId() };
}

// ───────────────────────── 도우미 ─────────────────────────

/** 부서 폴더(FOLDER_*) 바로 아래의 활동 폴더만 허용한다. */
function siteActivityFolder_(folderId) {
  const folder = DriveApp.getFolderById(String(folderId || ''));
  const roots = Object.keys(SITE_DEPT_FOLDER_PROP)
    .map((dept) => siteProps_().getProperty(SITE_DEPT_FOLDER_PROP[dept]))
    .filter(Boolean);
  const parents = folder.getParents();
  while (parents.hasNext()) {
    if (roots.indexOf(parents.next().getId()) >= 0) return folder;
  }
  throw new Error('부서 폴더 아래의 활동 폴더가 아니에요: ' + folderId);
}

function siteProps_() {
  return PropertiesService.getScriptProperties();
}

function siteProp_(key) {
  const v = siteProps_().getProperty(key);
  if (!v) throw new Error('스크립트 속성이 없습니다: ' + key);
  return v;
}

/** 부서 폴더 아래 "YYYY-MM-DD 활동명" 폴더. 같은 이름이 있으면 재사용(Code.gs 폼 처리와 같은 규칙) */
function siteGetOrCreateFolder_(dept, date, title) {
  const parent = DriveApp.getFolderById(siteProp_(SITE_DEPT_FOLDER_PROP[dept] || 'FOLDER_COMMON'));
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

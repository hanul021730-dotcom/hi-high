"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { Activity, Application, SiteData } from "@/lib/types";

type Tab = "overview" | "activities" | "review" | "members" | "ledger" | "finance" | "staff" | "history" | "forms" | "docs" | "settings" | "applications";
const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: "overview", label: "운영 대시보드", icon: "▦" },
  { id: "applications", label: "활동 신청", icon: "☑" },
  { id: "activities", label: "활동·일정", icon: "◫" },
  { id: "review", label: "활동 검수", icon: "✓" },
  { id: "members", label: "부원·부서", icon: "♙" },
  { id: "ledger", label: "정산·장부", icon: "₩" },
  { id: "finance", label: "월별 회비 공개", icon: "▤" },
  { id: "staff", label: "임원진", icon: "♧" },
  { id: "history", label: "연혁", icon: "◷" },
  { id: "forms", label: "양식함", icon: "▤" },
  { id: "docs", label: "인수인계", icon: "◈" },
  { id: "settings", label: "사이트 설정", icon: "⚙" },
];
const uid = () => crypto.randomUUID().slice(0, 12);

function ActivityInstagramFields({ activity, onChange, onUpload, disabled, uploading }: { activity: Activity; onChange: (patch: Partial<Activity>) => void; onUpload: (file: File) => void; disabled: boolean; uploading: boolean }) {
  const cover = activity.thumbnailUrl || activity.images?.[0];
  return <div className="activity-instagram-fields">
    <label>인스타그램 활동 게시글 주소<input type="url" value={activity.instagramUrl || ""} placeholder="https://www.instagram.com/p/.../" onChange={(event) => onChange({ instagramUrl: event.target.value })}/></label>
    <p className="muted">게시글 주소와 대표 사진 한 장만 등록하면 됩니다. 사진 카드를 누르면 인스타그램 게시글로 이동합니다.</p>
    <div className="activity-thumbnail-editor">
      {cover ? <img src={cover} alt="활동 카드 대표 사진 미리보기"/> : <div className="activity-thumbnail-placeholder">대표 사진 없음</div>}
      <div className="activity-thumbnail-controls">
        <label>대표 사진 업로드 (JPG·PNG·WebP, 최대 2MB)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled || uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) onUpload(file); event.target.value = ""; }}/></label>
        <button type="button" className="activity-thumbnail-paste" disabled={disabled || uploading} aria-label="대표 사진 붙여넣기" onPaste={(event) => {
          if (disabled || uploading) return;
          const image = Array.from(event.clipboardData.items).find((item) => item.type.startsWith("image/"))?.getAsFile();
          if (image) { event.preventDefault(); onUpload(image); }
        }}>사진을 복사한 뒤 여기를 클릭하고 Ctrl+V로 붙여넣기</button>
        {uploading && <span>업로드 중...</span>}
        {disabled && <span>데이터베이스 연결 후 사진 선택과 붙여넣기를 사용할 수 있습니다.</span>}
      </div>
    </div>
  </div>;
}

export default function AdminClient({ initialData, authenticated, databaseReady, passwordReady }: { initialData: SiteData | null; authenticated: boolean; databaseReady: boolean; passwordReady: boolean }) {
  const [authed, setAuthed] = useState(authenticated);
  const [password, setPassword] = useState("");
  const [data, setData] = useState<SiteData | null>(initialData);
  const [tab, setTab] = useState<Tab>("overview");
  const [applications, setApplications] = useState<Application[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [publishId, setPublishId] = useState<string | null>(null);
  const [photoChecked, setPhotoChecked] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!authed) return;
    fetch("/api/admin/applications").then((r) => r.json()).then((r) => setApplications(r.applications ?? [])).catch(() => {});
  }, [authed]);

  function update(next: SiteData) { setData(next); setDirty(true); setMessage(""); }
  function setField<K extends keyof SiteData>(key: K, value: SiteData[K]) { if (data) update({ ...data, [key]: value }); }
  function setRow<K extends "departments" | "activities" | "ledger" | "financeReports" | "staff" | "history" | "members" | "forms" | "docs" | "externalLinks">(key: K, index: number, patch: object) {
    if (!data) return;
    const rows = [...data[key]] as object[];
    rows[index] = { ...rows[index], ...patch };
    update({ ...data, [key]: rows } as SiteData);
  }
  function addRow<K extends "departments" | "activities" | "ledger" | "financeReports" | "staff" | "history" | "members" | "forms" | "docs" | "externalLinks">(key: K, row: object) {
    if (!data) return;
    update({ ...data, [key]: [...data[key], { id: uid(), ...row, ...(key === "activities" ? { published: false } : {}) }] } as SiteData);
  }
  function removeRow<K extends "departments" | "activities" | "ledger" | "financeReports" | "staff" | "history" | "members" | "forms" | "docs" | "externalLinks">(key: K, index: number) {
    if (!data || !confirm("이 항목을 삭제할까요?")) return;
    update({ ...data, [key]: data[key].filter((_, i) => i !== index) } as SiteData);
  }

  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "로그인에 실패했습니다."); setBusy(false); }
  }

  async function save(next = data) {
    if (!next) return; setBusy(true); setMessage("");
    try {
      const invalidPost = next.activities.find((activity) => activity.instagramUrl && !/^https:\/\/(www\.|m\.)?instagram\.com\/(p|reel|tv)\/[a-zA-Z0-9_-]+\/?(?:\?.*)?$/.test(activity.instagramUrl));
      if (invalidPost) throw new Error(`${invalidPost.title || "활동"}의 인스타그램 게시글 주소를 확인해 주세요.`);
      const response = await fetch("/api/admin/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData(next);
      setDirty(false); setMessage("저장했습니다. 공개 페이지에 바로 반영됩니다.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "저장하지 못했습니다."); }
    finally { setBusy(false); }
  }

  async function setPublished(id: string, published: boolean) {
    if (!data) return;
    const activity = data.activities.find((item) => item.id === id);
    if (published && (!activity?.thumbnailUrl || !activity.instagramUrl)) {
      setMessage("공개 전에 인스타그램 게시글 주소와 대표 사진을 모두 등록해 주세요.");
      setPublishId(null);
      return;
    }
    const next = { ...data, activities: data.activities.map((activity) => activity.id === id ? { ...activity, published } : activity) };
    await save(next);
    setPublishId(null);
    setPhotoChecked(false);
  }

  async function uploadThumbnail(activityId: string, file: File) {
    if (!data) return;
    if (file.size > 2_000_000) { setMessage("대표 사진은 2MB 이하로 올려 주세요."); return; }
    setUploadingId(activityId); setMessage("");
    try {
      const form = new FormData();
      form.set("activityId", activityId);
      form.set("image", file);
      const response = await fetch("/api/admin/media", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "이미지를 업로드하지 못했습니다.");
      setData((current) => current ? { ...current, activities: current.activities.map((activity) => activity.id === activityId ? { ...activity, thumbnailUrl: result.thumbnailUrl } : activity) } : current);
      setDirty(true);
      setMessage("대표 사진을 업로드했습니다. 변경사항 저장을 누르면 공개 카드에 반영됩니다.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "이미지를 업로드하지 못했습니다."); }
    finally { setUploadingId(null); }
  }

  async function logout() { await fetch("/api/admin/logout", { method: "POST" }); window.location.reload(); }

  async function changeStatus(id: number, status: Application["status"]) {
    const response = await fetch("/api/admin/applications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    if (response.ok) setApplications((items) => items.map((a) => a.id === id ? { ...a, status } : a));
  }

  if (!authed) return <main className="admin-login"><div className="login-card"><span className="admin-login-brand"><Image src="/images/hihigh-original-hand.png" alt="" width={36} height={36}/> HI-HIGH</span><p className="eyebrow">OPERATIONS SPACE</p><h1>운영진 로그인</h1><p>하이하이의 활동과 기록을 함께 관리해요.</p>{!passwordReady && <div className="admin-alert">운영진 비밀번호가 아직 설정되지 않았습니다. README의 환경변수 설정을 먼저 완료해 주세요.</div>}<form onSubmit={login}><label>운영진 비밀번호<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호 입력"/></label>{message && <p className="form-error" role="alert">{message}</p>}<button className="button button-dark submit-button" disabled={busy || !passwordReady}>{busy ? "확인 중..." : "로그인"}</button></form><a href="/">← 사이트로 돌아가기</a></div></main>;

  if (!data) return null;
  const balance = data.ledger.reduce((sum, e) => sum + e.amount, 0);
  return <main className="admin-shell"><aside className="admin-sidebar"><a className="admin-logo" href="/">✳ hihigh.</a><p>OPERATIONS</p><nav>{tabs.map((item) => <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}><span>{item.icon}</span>{item.label}{item.id === "applications" && applications.filter((a) => a.status === "pending").length > 0 && <b>{applications.filter((a) => a.status === "pending").length}</b>}</button>)}</nav><div className="sidebar-bottom"><a href="/" target="_blank" rel="noopener noreferrer">↗ 공개 사이트 보기</a><button onClick={logout}>로그아웃</button></div></aside><div className="admin-main"><header className="admin-top"><div><p className="eyebrow">HIHIGH ADMIN</p><h1>{tabs.find((item) => item.id === tab)?.label}</h1></div><div className="admin-top-actions"><span className={databaseReady ? "status-pill" : "status-pill warning"}>{databaseReady ? "● 데이터베이스 연결" : "● 데이터베이스 미설정"}</span>{dirty && <button className="button button-dark" disabled={busy || !databaseReady} onClick={() => save()}>{busy ? "저장 중..." : "변경사항 저장"}</button>}</div></header>{message && <div className="admin-message" role="status">{message}</div>}{!databaseReady && <div className="admin-alert">지금은 예시 내용만 보입니다. 데이터베이스를 연결하고 schema.sql을 실행해야 편집과 신청 접수가 저장됩니다.</div>}
    {tab === "overview" && <div className="admin-content"><div className="admin-stat-grid"><div className="admin-stat purple-stat"><span>등록된 활동</span><strong>{data.activities.length}</strong><small>전체 활동</small></div><div className="admin-stat"><span>대기 중인 신청</span><strong>{applications.filter((a) => a.status === "pending").length}</strong><small>확인이 필요해요</small></div><div className="admin-stat"><span>장부 잔액</span><strong>{balance.toLocaleString()}원</strong><small>전체 내역 기준</small></div></div><div className="admin-two-col"><section className="admin-panel"><h2>빠른 시작</h2><p>콘텐츠를 등록하면 공개 사이트에 바로 반영됩니다.</p><div className="quick-actions"><button onClick={() => setTab("activities")}>＋ 새 활동 등록 <span>→</span></button><button onClick={() => setTab("ledger")}>＋ 수입·지출 기록 <span>→</span></button><button onClick={() => setTab("settings")}>✎ 사이트 문구 수정 <span>→</span></button></div></section><section className="admin-panel"><h2>최근 신청</h2>{applications.length ? applications.slice(0, 4).map((a) => <div className="recent-row" key={a.id}><div><strong>{a.applicantName}</strong><span>{a.activityTitle}</span></div><small>{a.status === "pending" ? "대기" : a.status === "approved" ? "승인" : "반려"}</small></div>) : <p className="muted">아직 접수된 신청이 없습니다.</p>}</section></div></div>}
    {tab === "applications" && <div className="admin-content"><div className="admin-panel"><h2>활동 신청 관리</h2><p>신청자 연락처는 운영진만 볼 수 있습니다. 신청을 확인한 뒤 직접 안내해 주세요.</p>{applications.length ? <div className="application-list">{applications.map((a) => <article key={a.id} className="application-row"><div><span className="tag">{a.status === "pending" ? "대기" : a.status === "approved" ? "승인" : "반려"}</span><h3>{a.applicantName} <small>· {a.activityTitle}</small></h3><p>{a.contact}</p>{a.note && <blockquote>{a.note}</blockquote>}<small>{new Date(a.createdAt).toLocaleString("ko-KR")}</small></div><div className="application-actions"><button onClick={() => changeStatus(a.id, "approved")}>승인</button><button onClick={() => changeStatus(a.id, "rejected")}>반려</button></div></article>)}</div> : <p className="muted">아직 접수된 신청이 없습니다.</p>}</div></div>}
    {tab === "activities" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>활동과 일정</h2><p>등록한 활동은 활동 페이지와 일정 페이지에 함께 표시됩니다.</p></div><button className="small-add" onClick={() => addRow("activities", { title: "", date: "", time: "", place: "", department: "", description: "", capacity: 0, status: "open" })}>＋ 활동 추가</button></div>{data.activities.map((a, i) => <div className="editor-card" key={a.id}><div className="editor-card-head"><b>활동 {i + 1}</b><button className="danger-link" onClick={() => removeRow("activities", i)}>삭제</button></div><div className="field-grid"><label>활동명<input value={a.title} onChange={(e) => setRow("activities", i, { title: e.target.value })}/></label><label>담당 부서<select value={a.department} onChange={(e) => setRow("activities", i, { department: e.target.value })}><option value="">선택</option>{data.departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}</select></label><label>날짜<input type="date" value={a.date} onChange={(e) => setRow("activities", i, { date: e.target.value })}/></label><label>시간<input value={a.time} placeholder="예: 14:00–17:00" onChange={(e) => setRow("activities", i, { time: e.target.value })}/></label><label>장소<input value={a.place} onChange={(e) => setRow("activities", i, { place: e.target.value })}/></label><label>정원<input type="number" min="0" value={a.capacity} onChange={(e) => setRow("activities", i, { capacity: Number(e.target.value) })}/></label><label>상태<select value={a.status} onChange={(e) => setRow("activities", i, { status: e.target.value })}><option value="open">신청 가능</option><option value="closed">마감</option></select></label></div><label>활동 설명<textarea rows={3} value={a.description} onChange={(e) => setRow("activities", i, { description: e.target.value })}/></label><ActivityInstagramFields activity={a} onChange={(patch) => setRow("activities", i, patch)} onUpload={(file) => uploadThumbnail(a.id, file)} disabled={!databaseReady} uploading={uploadingId === a.id}/></div>)}{data.activities.length === 0 && <p className="muted">등록된 활동이 없습니다. 첫 활동을 추가해 보세요.</p>}</div></div>}
    {tab === "members" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>부서 소개</h2><p>동아리 소개 페이지에 표시됩니다.</p></div><button className="small-add" onClick={() => addRow("departments", { name: "", description: "", color: "mint" })}>＋ 부서 추가</button></div>{data.departments.map((d, i) => <div className="editor-card" key={d.id}><div className="editor-card-head"><b>부서 {i + 1}</b><button className="danger-link" onClick={() => removeRow("departments", i)}>삭제</button></div><div className="field-grid"><label>부서명<input value={d.name} onChange={(e) => setRow("departments", i, { name: e.target.value })}/></label><label>색상<select value={d.color} onChange={(e) => setRow("departments", i, { color: e.target.value })}><option value="mint">민트</option><option value="peach">피치</option><option value="lavender">라벤더</option></select></label></div><label>설명<textarea rows={2} value={d.description} onChange={(e) => setRow("departments", i, { description: e.target.value })}/></label></div>)}</div><div className="admin-panel"><div className="editor-heading"><div><h2>이달의 활동왕</h2><p>이름과 점수를 등록하면 공개 대시보드에 상위 3명이 표시됩니다. 공개 동의를 받은 이름만 입력하세요.</p></div><button className="small-add" onClick={() => addRow("members", { name: "", department: "", points: 0 })}>＋ 부원 추가</button></div>{data.members.map((m, i) => <div className="editor-card" key={m.id}><div className="editor-card-head"><b>부원 {i + 1}</b><button className="danger-link" onClick={() => removeRow("members", i)}>삭제</button></div><div className="field-grid three"><label>이름<input value={m.name} onChange={(e) => setRow("members", i, { name: e.target.value })}/></label><label>부서<input value={m.department} onChange={(e) => setRow("members", i, { department: e.target.value })}/></label><label>점수<input type="number" min="0" value={m.points} onChange={(e) => setRow("members", i, { points: Number(e.target.value) })}/></label></div></div>)}</div></div>}
    {tab === "ledger" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>모임통장 정산</h2><p>수입은 양수, 지출은 음수로 입력하세요. 공개 체크한 항목만 일반 부원에게 보입니다.</p></div><button className="small-add" onClick={() => addRow("ledger", { date: "", category: "", description: "", amount: 0, public: false })}>＋ 내역 추가</button></div><div className="ledger-summary">전체 장부 잔액 <strong>{balance.toLocaleString()}원</strong></div>{data.ledger.map((e, i) => <div className="editor-card" key={e.id}><div className="editor-card-head"><b>내역 {i + 1}</b><button className="danger-link" onClick={() => removeRow("ledger", i)}>삭제</button></div><div className="field-grid"><label>날짜<input type="date" value={e.date} onChange={(ev) => setRow("ledger", i, { date: ev.target.value })}/></label><label>구분<input value={e.category} placeholder="예: 회비, 활동비" onChange={(ev) => setRow("ledger", i, { category: ev.target.value })}/></label><label>금액 (지출은 -)<input type="number" value={e.amount} onChange={(ev) => setRow("ledger", i, { amount: Number(ev.target.value) })}/></label></div><label>내용<input value={e.description} onChange={(ev) => setRow("ledger", i, { description: ev.target.value })}/></label><label className="checkbox-label"><input type="checkbox" checked={e.public} onChange={(ev) => setRow("ledger", i, { public: ev.target.checked })}/> 공개 대시보드에 표시</label></div>)}{data.ledger.length === 0 && <p className="muted">장부 내역이 없습니다.</p>}</div></div>}
    {tab === "forms" && <div className="admin-content"><LinkEditor title="양식함" description="Google Form·Sheet 양식의 공유 링크를 모아 관리합니다. 링크 권한은 Google에서 별도로 설정하세요." rows={data.forms} onAdd={() => addRow("forms", { title: "", description: "", url: "" })} onChange={(i, patch) => setRow("forms", i, patch)} onRemove={(i) => removeRow("forms", i)}/></div>}
    {tab === "docs" && <div className="admin-content"><LinkEditor title="인수인계 문서" description="다음 기수 운영진이 참고할 Google Docs·Notion 등의 문서 링크를 모읍니다. 링크 권한은 원본 서비스에서 관리하세요." rows={data.docs} onAdd={() => addRow("docs", { title: "", description: "", url: "" })} onChange={(i, patch) => setRow("docs", i, patch)} onRemove={(i) => removeRow("docs", i)}/></div>}
    {tab === "settings" && <div className="admin-content"><div className="admin-panel"><h2>사이트 기본 정보</h2><p>홈과 소개 페이지의 문구를 코드 수정 없이 바꿀 수 있습니다.</p><div className="field-grid"><label>동아리 이름<input value={data.siteName} onChange={(e) => setField("siteName", e.target.value)}/></label><label>연락 이메일<input value={data.contactEmail} onChange={(e) => setField("contactEmail", e.target.value)}/></label></div><label>한 줄 소개<input value={data.tagline} onChange={(e) => setField("tagline", e.target.value)}/></label><label>동아리 소개<textarea rows={5} value={data.introduction} onChange={(e) => setField("introduction", e.target.value)}/></label><label>홈 알림 문구<input value={data.heroNotice} onChange={(e) => setField("heroNotice", e.target.value)}/></label></div><LinkEditor title="외부 링크" description="Google Calendar 링크는 제목에 '캘린더'를 포함하면 일정 페이지에 표시됩니다." rows={data.externalLinks} onAdd={() => addRow("externalLinks", { title: "", description: "", url: "" })} onChange={(i, patch) => setRow("externalLinks", i, patch)} onRemove={(i) => removeRow("externalLinks", i)}/></div>}
    {tab === "review" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>활동 검수와 공개</h2><p>사진·후기를 입력하고 확인한 뒤 공개하세요. 비공개로 바꾸면 공개 목록과 상세 링크에서 바로 사라집니다.</p></div><button className="small-add" onClick={() => addRow("activities", { title: "", date: "", time: "", place: "", department: "", description: "", capacity: 0, status: "closed", published: false, type: "", review: "", author: "", participants: 0, thumbnailUrl: "", instagramUrl: "" })}>＋ 검수할 활동 추가</button></div>{data.activities.length ? data.activities.map((activity, index) => <div className="editor-card review-card" key={activity.id}><div className="editor-card-head"><b>{activity.title || `새 활동 ${index + 1}`}</b><span className={`review-status ${activity.published === false ? "draft" : "live"}`}>{activity.published === false ? "비공개" : "공개 중"}</span></div><div className="field-grid"><label>활동명<input value={activity.title} onChange={(event) => setRow("activities", index, { title: event.target.value })}/></label><label>담당 부서<select value={activity.department} onChange={(event) => setRow("activities", index, { department: event.target.value })}><option value="">선택</option>{data.departments.map((department) => <option key={department.id} value={department.name}>{department.name}</option>)}</select></label><label>날짜<input type="date" value={activity.date} onChange={(event) => setRow("activities", index, { date: event.target.value })}/></label><label>유형<input value={activity.type || ""} placeholder="봉사, 버킷 등" onChange={(event) => setRow("activities", index, { type: event.target.value })}/></label><label>작성자<input value={activity.author || ""} onChange={(event) => setRow("activities", index, { author: event.target.value })}/></label><label>참여 인원<input type="number" min="0" step="1" inputMode="numeric" placeholder="예: 100" value={activity.participants || ""} onChange={(event) => setRow("activities", index, { participants: Number(event.target.value) })}/></label></div><label>활동 소개<input value={activity.description} onChange={(event) => setRow("activities", index, { description: event.target.value })}/></label><label>활동 후기<textarea rows={5} value={activity.review || ""} onChange={(event) => setRow("activities", index, { review: event.target.value })}/></label><ActivityInstagramFields activity={activity} onChange={(patch) => setRow("activities", index, patch)} onUpload={(file) => uploadThumbnail(activity.id, file)} disabled={!databaseReady} uploading={uploadingId === activity.id}/><div className="review-actions">{activity.published === false ? <button disabled={busy || !databaseReady || !activity.title} onClick={() => { setPublishId(activity.id); setPhotoChecked(false); }}>공개하기</button> : <button disabled={busy || !databaseReady} onClick={() => setPublished(activity.id, false)}>비공개로 바꾸기</button>}{activity.published !== false && <a href="/activities" target="_blank" rel="noopener noreferrer">활동 목록에서 보기</a>}</div></div>) : <p className="muted">검수할 활동이 아직 없습니다.</p>}</div></div>}
    {tab === "finance" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>월별 회비 내역</h2><p>총무 공지문과 숫자를 입력하고 공개를 선택하세요. 공개한 월만 부원에게 표시됩니다.</p></div><button className="small-add" onClick={() => addRow("financeReports", { month: "", income: 0, expense: 0, balance: 0, report: "", published: false })}>＋ 월별 내역 추가</button></div>{data.financeReports.map((report, index) => <div className="editor-card" key={report.id}><div className="editor-card-head"><b>{report.month || "새 월별 내역"}</b><button className="danger-link" onClick={() => removeRow("financeReports", index)}>삭제</button></div><div className="field-grid"><label>월<input type="month" value={report.month} onChange={(event) => setRow("financeReports", index, { month: event.target.value })}/></label><label>수입<input type="number" min="0" value={report.income} onChange={(event) => setRow("financeReports", index, { income: Number(event.target.value) })}/></label><label>지출<input type="number" min="0" value={report.expense} onChange={(event) => setRow("financeReports", index, { expense: Number(event.target.value) })}/></label><label>잔액<input type="number" value={report.balance} onChange={(event) => setRow("financeReports", index, { balance: Number(event.target.value) })}/></label></div><label>총무 공지문 원문<textarea rows={9} value={report.report} onChange={(event) => setRow("financeReports", index, { report: event.target.value })}/></label><label className="checkbox-label"><input type="checkbox" checked={report.published} onChange={(event) => setRow("financeReports", index, { published: event.target.checked })}/> 공개 사이트에 표시</label></div>)}{data.financeReports.length === 0 && <p className="muted">월별 내역을 추가하면 회비 페이지에서 볼 수 있습니다.</p>}</div></div>}
    {tab === "staff" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>임원진 소개</h2><p>현재 기수와 역대 임원진을 편집할 수 있습니다. 샘플 이름은 실제 명단으로 바꿔 주세요.</p></div><button className="small-add" onClick={() => addRow("staff", { term: data.currentTerm, name: "", role: "", message: "", imageUrl: "", active: true })}>＋ 임원진 추가</button></div>{data.staff.map((member, index) => <div className="editor-card" key={member.id}><div className="editor-card-head"><b>{member.name || "새 임원진"}</b><button className="danger-link" onClick={() => removeRow("staff", index)}>삭제</button></div><div className="field-grid"><label>기수<input value={member.term} onChange={(event) => setRow("staff", index, { term: event.target.value })}/></label><label>이름<input value={member.name} onChange={(event) => setRow("staff", index, { name: event.target.value })}/></label><label>직책<input value={member.role} onChange={(event) => setRow("staff", index, { role: event.target.value })}/></label><label>사진 주소<input type="url" value={member.imageUrl} onChange={(event) => setRow("staff", index, { imageUrl: event.target.value })}/></label></div><label>한 줄 소개<input value={member.message} onChange={(event) => setRow("staff", index, { message: event.target.value })}/></label><label className="checkbox-label"><input type="checkbox" checked={member.active} onChange={(event) => setRow("staff", index, { active: event.target.checked })}/> 현재 활동 중</label></div>)}</div></div>}
    {tab === "history" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>하이하이 연혁</h2><p>실제 연혁만 입력해 주세요. 연도 내림차순으로 표시됩니다.</p></div><button className="small-add" onClick={() => addRow("history", { year: String(new Date().getFullYear()), text: "", order: 0 })}>＋ 연혁 추가</button></div>{data.history.map((item, index) => <div className="editor-card" key={item.id}><div className="editor-card-head"><b>{item.year || "새 연혁"}</b><button className="danger-link" onClick={() => removeRow("history", index)}>삭제</button></div><div className="field-grid"><label>연도<input value={item.year} onChange={(event) => setRow("history", index, { year: event.target.value })}/></label><label>순서<input type="number" min="0" value={item.order} onChange={(event) => setRow("history", index, { order: Number(event.target.value) })}/></label></div><label>내용<input value={item.text} onChange={(event) => setRow("history", index, { text: event.target.value })}/></label></div>)}</div></div>}
    {tab === "settings" && <div className="admin-content"><div className="admin-panel"><h2>첫 화면과 공개 설정</h2><p>활동 신청은 외부 사이트로 이동합니다. 주소 변경 시 여기에서 수정하세요.</p><div className="field-grid"><label>첫 화면 제목<input value={data.bannerTitle} onChange={(event) => setField("bannerTitle", event.target.value)}/></label><label>첫 화면 부제<input value={data.bannerSubtitle} onChange={(event) => setField("bannerSubtitle", event.target.value)}/></label><label>활동 인원<input type="number" min="0" value={data.memberCount} onChange={(event) => setField("memberCount", Number(event.target.value))}/></label><label>시작 연도<input type="number" min="0" value={data.foundedYear} onChange={(event) => setField("foundedYear", Number(event.target.value))}/></label><label>현재 기수<input value={data.currentTerm} onChange={(event) => setField("currentTerm", event.target.value)}/></label><label>활동 신청 URL<input type="url" value={data.applicationUrl} onChange={(event) => setField("applicationUrl", event.target.value)}/></label><label>인스타그램 URL<input type="url" value={data.instagramUrl} onChange={(event) => setField("instagramUrl", event.target.value)}/></label></div><label className="checkbox-label"><input type="checkbox" checked={data.financeOn} onChange={(event) => setField("financeOn", event.target.checked)}/> 회비 내역 메뉴 공개</label><label className="checkbox-label"><input type="checkbox" checked={data.noticeOn} onChange={(event) => setField("noticeOn", event.target.checked)}/> 상단 공지 표시</label><div className="field-grid"><label>공지 문구<input value={data.noticeText} onChange={(event) => setField("noticeText", event.target.value)}/></label><label>공지 링크<input type="url" value={data.noticeUrl} onChange={(event) => setField("noticeUrl", event.target.value)}/></label></div></div></div>}
    {publishId && <div className="admin-modal-backdrop" role="presentation"><div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="publish-title"><h2 id="publish-title">이 활동을 공개할까요?</h2><p>사진과 후기의 공개 가능 여부를 확인해 주세요.</p><label className="checkbox-label"><input type="checkbox" checked={photoChecked} onChange={(event) => setPhotoChecked(event.target.checked)}/> 사진 속 비동의자·미성년자·외부인 얼굴을 확인했습니다.</label><div><button type="button" onClick={() => setPublishId(null)}>취소</button><button type="button" disabled={!photoChecked || busy} onClick={() => setPublished(publishId, true)}>공개하기</button></div></div></div>}
  </div></main>;
}

function LinkEditor({ title, description, rows, onAdd, onChange, onRemove }: { title: string; description: string; rows: { id: string; title: string; description: string; url: string }[]; onAdd: () => void; onChange: (index: number, patch: object) => void; onRemove: (index: number) => void }) {
  return <div className="admin-panel"><div className="editor-heading"><div><h2>{title}</h2><p>{description}</p></div><button className="small-add" onClick={onAdd}>＋ 링크 추가</button></div>{rows.map((row, i) => <div className="editor-card" key={row.id}><div className="editor-card-head"><b>링크 {i + 1}</b><button className="danger-link" onClick={() => onRemove(i)}>삭제</button></div><div className="field-grid"><label>제목<input value={row.title} onChange={(e) => onChange(i, { title: e.target.value })}/></label><label>URL<input type="url" value={row.url} onChange={(e) => onChange(i, { url: e.target.value })} placeholder="https://..."/></label></div><label>설명<input value={row.description} onChange={(e) => onChange(i, { description: e.target.value })}/></label></div>)}{rows.length === 0 && <p className="muted">등록된 링크가 없습니다.</p>}</div>;
}

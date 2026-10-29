"use client";

import { useEffect, useState } from "react";
import type { Application, SiteData } from "@/lib/types";

type Tab = "overview" | "activities" | "members" | "ledger" | "forms" | "docs" | "settings" | "applications";
const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: "overview", label: "운영 대시보드", icon: "▦" },
  { id: "applications", label: "활동 신청", icon: "☑" },
  { id: "activities", label: "활동·일정", icon: "◫" },
  { id: "members", label: "부원·부서", icon: "♙" },
  { id: "ledger", label: "정산·장부", icon: "₩" },
  { id: "forms", label: "양식함", icon: "▤" },
  { id: "docs", label: "인수인계", icon: "◈" },
  { id: "settings", label: "사이트 설정", icon: "⚙" },
];
const uid = () => crypto.randomUUID().slice(0, 12);

export default function AdminClient({ initialData, authenticated, databaseReady, passwordReady }: { initialData: SiteData | null; authenticated: boolean; databaseReady: boolean; passwordReady: boolean }) {
  const [authed, setAuthed] = useState(authenticated);
  const [password, setPassword] = useState("");
  const [data, setData] = useState<SiteData | null>(initialData);
  const [tab, setTab] = useState<Tab>("overview");
  const [applications, setApplications] = useState<Application[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!authed) return;
    fetch("/api/admin/applications").then((r) => r.json()).then((r) => setApplications(r.applications ?? [])).catch(() => {});
  }, [authed]);

  function update(next: SiteData) { setData(next); setDirty(true); setMessage(""); }
  function setField<K extends keyof SiteData>(key: K, value: SiteData[K]) { if (data) update({ ...data, [key]: value }); }
  function setRow<K extends "departments" | "activities" | "ledger" | "members" | "forms" | "docs" | "externalLinks">(key: K, index: number, patch: object) {
    if (!data) return;
    const rows = [...data[key]] as object[];
    rows[index] = { ...rows[index], ...patch };
    update({ ...data, [key]: rows } as SiteData);
  }
  function addRow<K extends "departments" | "activities" | "ledger" | "members" | "forms" | "docs" | "externalLinks">(key: K, row: object) {
    if (!data) return;
    update({ ...data, [key]: [...data[key], { id: uid(), ...row }] } as SiteData);
  }
  function removeRow<K extends "departments" | "activities" | "ledger" | "members" | "forms" | "docs" | "externalLinks">(key: K, index: number) {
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

  async function save() {
    if (!data) return; setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setDirty(false); setMessage("저장했습니다. 공개 페이지에 바로 반영됩니다.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "저장하지 못했습니다."); }
    finally { setBusy(false); }
  }

  async function logout() { await fetch("/api/admin/logout", { method: "POST" }); window.location.reload(); }

  async function changeStatus(id: number, status: Application["status"]) {
    const response = await fetch("/api/admin/applications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    if (response.ok) setApplications((items) => items.map((a) => a.id === id ? { ...a, status } : a));
  }

  if (!authed) return <main className="admin-login"><div className="login-card"><span className="admin-logo">✳ hihigh.</span><p className="eyebrow">OPERATIONS SPACE</p><h1>운영진 공간</h1><p>하이하이의 활동과 기록을 함께 관리해요.</p>{!passwordReady && <div className="admin-alert">운영진 비밀번호가 아직 설정되지 않았습니다. README의 환경변수 설정을 먼저 완료해 주세요.</div>}<form onSubmit={login}><label>운영진 비밀번호<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호 입력"/></label>{message && <p className="form-error" role="alert">{message}</p>}<button className="button button-dark submit-button" disabled={busy || !passwordReady}>{busy ? "확인 중..." : "들어가기 →"}</button></form><a href="/">← 사이트로 돌아가기</a></div></main>;

  if (!data) return null;
  const balance = data.ledger.reduce((sum, e) => sum + e.amount, 0);
  return <main className="admin-shell"><aside className="admin-sidebar"><a className="admin-logo" href="/">✳ hihigh.</a><p>OPERATIONS</p><nav>{tabs.map((item) => <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}><span>{item.icon}</span>{item.label}{item.id === "applications" && applications.filter((a) => a.status === "pending").length > 0 && <b>{applications.filter((a) => a.status === "pending").length}</b>}</button>)}</nav><div className="sidebar-bottom"><a href="/" target="_blank" rel="noopener noreferrer">↗ 공개 사이트 보기</a><button onClick={logout}>로그아웃</button></div></aside><div className="admin-main"><header className="admin-top"><div><p className="eyebrow">HIHIGH ADMIN</p><h1>{tabs.find((item) => item.id === tab)?.label}</h1></div><div className="admin-top-actions"><span className={databaseReady ? "status-pill" : "status-pill warning"}>{databaseReady ? "● 데이터베이스 연결" : "● 데이터베이스 미설정"}</span>{dirty && <button className="button button-dark" disabled={busy || !databaseReady} onClick={save}>{busy ? "저장 중..." : "변경사항 저장"}</button>}</div></header>{message && <div className="admin-message" role="status">{message}</div>}{!databaseReady && <div className="admin-alert">지금은 예시 내용만 보입니다. 데이터베이스를 연결하고 schema.sql을 실행해야 편집과 신청 접수가 저장됩니다.</div>}
    {tab === "overview" && <div className="admin-content"><div className="admin-stat-grid"><div className="admin-stat purple-stat"><span>등록된 활동</span><strong>{data.activities.length}</strong><small>전체 활동</small></div><div className="admin-stat"><span>대기 중인 신청</span><strong>{applications.filter((a) => a.status === "pending").length}</strong><small>확인이 필요해요</small></div><div className="admin-stat"><span>장부 잔액</span><strong>{balance.toLocaleString()}원</strong><small>전체 내역 기준</small></div></div><div className="admin-two-col"><section className="admin-panel"><h2>빠른 시작</h2><p>콘텐츠를 등록하면 공개 사이트에 바로 반영됩니다.</p><div className="quick-actions"><button onClick={() => setTab("activities")}>＋ 새 활동 등록 <span>→</span></button><button onClick={() => setTab("ledger")}>＋ 수입·지출 기록 <span>→</span></button><button onClick={() => setTab("settings")}>✎ 사이트 문구 수정 <span>→</span></button></div></section><section className="admin-panel"><h2>최근 신청</h2>{applications.length ? applications.slice(0, 4).map((a) => <div className="recent-row" key={a.id}><div><strong>{a.applicantName}</strong><span>{a.activityTitle}</span></div><small>{a.status === "pending" ? "대기" : a.status === "approved" ? "승인" : "반려"}</small></div>) : <p className="muted">아직 접수된 신청이 없습니다.</p>}</section></div></div>}
    {tab === "applications" && <div className="admin-content"><div className="admin-panel"><h2>활동 신청 관리</h2><p>신청자 연락처는 운영진만 볼 수 있습니다. 신청을 확인한 뒤 직접 안내해 주세요.</p>{applications.length ? <div className="application-list">{applications.map((a) => <article key={a.id} className="application-row"><div><span className="tag">{a.status === "pending" ? "대기" : a.status === "approved" ? "승인" : "반려"}</span><h3>{a.applicantName} <small>· {a.activityTitle}</small></h3><p>{a.contact}</p>{a.note && <blockquote>{a.note}</blockquote>}<small>{new Date(a.createdAt).toLocaleString("ko-KR")}</small></div><div className="application-actions"><button onClick={() => changeStatus(a.id, "approved")}>승인</button><button onClick={() => changeStatus(a.id, "rejected")}>반려</button></div></article>)}</div> : <p className="muted">아직 접수된 신청이 없습니다.</p>}</div></div>}
    {tab === "activities" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>활동과 일정</h2><p>등록한 활동은 활동 페이지와 일정 페이지에 함께 표시됩니다.</p></div><button className="small-add" onClick={() => addRow("activities", { title: "", date: "", time: "", place: "", department: "", description: "", capacity: 0, status: "open" })}>＋ 활동 추가</button></div>{data.activities.map((a, i) => <div className="editor-card" key={a.id}><div className="editor-card-head"><b>활동 {i + 1}</b><button className="danger-link" onClick={() => removeRow("activities", i)}>삭제</button></div><div className="field-grid"><label>활동명<input value={a.title} onChange={(e) => setRow("activities", i, { title: e.target.value })}/></label><label>담당 부서<select value={a.department} onChange={(e) => setRow("activities", i, { department: e.target.value })}><option value="">선택</option>{data.departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}</select></label><label>날짜<input type="date" value={a.date} onChange={(e) => setRow("activities", i, { date: e.target.value })}/></label><label>시간<input value={a.time} placeholder="예: 14:00–17:00" onChange={(e) => setRow("activities", i, { time: e.target.value })}/></label><label>장소<input value={a.place} onChange={(e) => setRow("activities", i, { place: e.target.value })}/></label><label>정원<input type="number" min="0" value={a.capacity} onChange={(e) => setRow("activities", i, { capacity: Number(e.target.value) })}/></label><label>상태<select value={a.status} onChange={(e) => setRow("activities", i, { status: e.target.value })}><option value="open">신청 가능</option><option value="closed">마감</option></select></label></div><label>활동 설명<textarea rows={3} value={a.description} onChange={(e) => setRow("activities", i, { description: e.target.value })}/></label></div>)}{data.activities.length === 0 && <p className="muted">등록된 활동이 없습니다. 첫 활동을 추가해 보세요.</p>}</div></div>}
    {tab === "members" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>부서 소개</h2><p>동아리 소개 페이지에 표시됩니다.</p></div><button className="small-add" onClick={() => addRow("departments", { name: "", description: "", color: "mint" })}>＋ 부서 추가</button></div>{data.departments.map((d, i) => <div className="editor-card" key={d.id}><div className="editor-card-head"><b>부서 {i + 1}</b><button className="danger-link" onClick={() => removeRow("departments", i)}>삭제</button></div><div className="field-grid"><label>부서명<input value={d.name} onChange={(e) => setRow("departments", i, { name: e.target.value })}/></label><label>색상<select value={d.color} onChange={(e) => setRow("departments", i, { color: e.target.value })}><option value="mint">민트</option><option value="peach">피치</option><option value="lavender">라벤더</option></select></label></div><label>설명<textarea rows={2} value={d.description} onChange={(e) => setRow("departments", i, { description: e.target.value })}/></label></div>)}</div><div className="admin-panel"><div className="editor-heading"><div><h2>이달의 활동왕</h2><p>이름과 점수를 등록하면 공개 대시보드에 상위 3명이 표시됩니다. 공개 동의를 받은 이름만 입력하세요.</p></div><button className="small-add" onClick={() => addRow("members", { name: "", department: "", points: 0 })}>＋ 부원 추가</button></div>{data.members.map((m, i) => <div className="editor-card" key={m.id}><div className="editor-card-head"><b>부원 {i + 1}</b><button className="danger-link" onClick={() => removeRow("members", i)}>삭제</button></div><div className="field-grid three"><label>이름<input value={m.name} onChange={(e) => setRow("members", i, { name: e.target.value })}/></label><label>부서<input value={m.department} onChange={(e) => setRow("members", i, { department: e.target.value })}/></label><label>점수<input type="number" min="0" value={m.points} onChange={(e) => setRow("members", i, { points: Number(e.target.value) })}/></label></div></div>)}</div></div>}
    {tab === "ledger" && <div className="admin-content"><div className="admin-panel"><div className="editor-heading"><div><h2>모임통장 정산</h2><p>수입은 양수, 지출은 음수로 입력하세요. 공개 체크한 항목만 일반 부원에게 보입니다.</p></div><button className="small-add" onClick={() => addRow("ledger", { date: "", category: "", description: "", amount: 0, public: false })}>＋ 내역 추가</button></div><div className="ledger-summary">전체 장부 잔액 <strong>{balance.toLocaleString()}원</strong></div>{data.ledger.map((e, i) => <div className="editor-card" key={e.id}><div className="editor-card-head"><b>내역 {i + 1}</b><button className="danger-link" onClick={() => removeRow("ledger", i)}>삭제</button></div><div className="field-grid"><label>날짜<input type="date" value={e.date} onChange={(ev) => setRow("ledger", i, { date: ev.target.value })}/></label><label>구분<input value={e.category} placeholder="예: 회비, 활동비" onChange={(ev) => setRow("ledger", i, { category: ev.target.value })}/></label><label>금액 (지출은 -)<input type="number" value={e.amount} onChange={(ev) => setRow("ledger", i, { amount: Number(ev.target.value) })}/></label></div><label>내용<input value={e.description} onChange={(ev) => setRow("ledger", i, { description: ev.target.value })}/></label><label className="checkbox-label"><input type="checkbox" checked={e.public} onChange={(ev) => setRow("ledger", i, { public: ev.target.checked })}/> 공개 대시보드에 표시</label></div>)}{data.ledger.length === 0 && <p className="muted">장부 내역이 없습니다.</p>}</div></div>}
    {tab === "forms" && <div className="admin-content"><LinkEditor title="양식함" description="Google Form·Sheet 양식의 공유 링크를 모아 관리합니다. 링크 권한은 Google에서 별도로 설정하세요." rows={data.forms} onAdd={() => addRow("forms", { title: "", description: "", url: "" })} onChange={(i, patch) => setRow("forms", i, patch)} onRemove={(i) => removeRow("forms", i)}/></div>}
    {tab === "docs" && <div className="admin-content"><LinkEditor title="인수인계 문서" description="다음 기수 운영진이 참고할 Google Docs·Notion 등의 문서 링크를 모읍니다. 링크 권한은 원본 서비스에서 관리하세요." rows={data.docs} onAdd={() => addRow("docs", { title: "", description: "", url: "" })} onChange={(i, patch) => setRow("docs", i, patch)} onRemove={(i) => removeRow("docs", i)}/></div>}
    {tab === "settings" && <div className="admin-content"><div className="admin-panel"><h2>사이트 기본 정보</h2><p>홈과 소개 페이지의 문구를 코드 수정 없이 바꿀 수 있습니다.</p><div className="field-grid"><label>동아리 이름<input value={data.siteName} onChange={(e) => setField("siteName", e.target.value)}/></label><label>연락 이메일<input value={data.contactEmail} onChange={(e) => setField("contactEmail", e.target.value)}/></label></div><label>한 줄 소개<input value={data.tagline} onChange={(e) => setField("tagline", e.target.value)}/></label><label>동아리 소개<textarea rows={5} value={data.introduction} onChange={(e) => setField("introduction", e.target.value)}/></label><label>홈 알림 문구<input value={data.heroNotice} onChange={(e) => setField("heroNotice", e.target.value)}/></label></div><LinkEditor title="외부 링크" description="Google Calendar 링크는 제목에 '캘린더'를 포함하면 일정 페이지에 표시됩니다." rows={data.externalLinks} onAdd={() => addRow("externalLinks", { title: "", description: "", url: "" })} onChange={(i, patch) => setRow("externalLinks", i, patch)} onRemove={(i) => removeRow("externalLinks", i)}/></div>}
  </div></main>;
}

function LinkEditor({ title, description, rows, onAdd, onChange, onRemove }: { title: string; description: string; rows: { id: string; title: string; description: string; url: string }[]; onAdd: () => void; onChange: (index: number, patch: object) => void; onRemove: (index: number) => void }) {
  return <div className="admin-panel"><div className="editor-heading"><div><h2>{title}</h2><p>{description}</p></div><button className="small-add" onClick={onAdd}>＋ 링크 추가</button></div>{rows.map((row, i) => <div className="editor-card" key={row.id}><div className="editor-card-head"><b>링크 {i + 1}</b><button className="danger-link" onClick={() => onRemove(i)}>삭제</button></div><div className="field-grid"><label>제목<input value={row.title} onChange={(e) => onChange(i, { title: e.target.value })}/></label><label>URL<input type="url" value={row.url} onChange={(e) => onChange(i, { url: e.target.value })} placeholder="https://..."/></label></div><label>설명<input value={row.description} onChange={(e) => onChange(i, { description: e.target.value })}/></label></div>)}{rows.length === 0 && <p className="muted">등록된 링크가 없습니다.</p>}</div>;
}

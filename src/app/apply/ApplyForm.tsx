"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import type { Activity } from "@/lib/types";

function Form({ activities }: { activities: Activity[] }) {
  const params = useSearchParams();
  const [activityId, setActivityId] = useState(params.get("activity") ?? "");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!agree) return setMessage("개인정보 수집에 동의해 주세요.");
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activityId, applicantName: name, contact, note }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "신청하지 못했습니다.");
      setDone(true);
    } catch (error) { setMessage(error instanceof Error ? error.message : "잠시 후 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }

  if (done) return <div className="form-card success-card"><div className="success-icon">✓</div><h2>신청이 접수됐어요!</h2><p>운영진이 확인한 뒤 입력한 연락처로 안내드릴게요.</p><button className="button button-dark" onClick={() => { setDone(false); setName(""); setContact(""); setNote(""); }}>다른 활동 신청하기</button></div>;
  return <form className="form-card" onSubmit={submit}><h2>활동 신청서</h2><p className="form-subtitle">* 표시된 항목은 꼭 입력해 주세요.</p><label>참여할 활동 *<select required value={activityId} onChange={(e) => setActivityId(e.target.value)}><option value="">활동을 선택해 주세요</option>{activities.map((a) => <option key={a.id} value={a.id}>{a.title} ({a.date})</option>)}</select></label>{activities.length === 0 && <p className="form-hint">현재 신청 가능한 활동이 없습니다.</p>}<label>이름 *<input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="이름을 입력해 주세요"/></label><label>연락처 *<input required maxLength={120} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="전화번호 또는 이메일"/></label><label>전하고 싶은 말<textarea rows={4} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="궁금한 점이 있다면 적어 주세요"/></label><label className="checkbox-label"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}/><span>신청 확인과 안내를 위해 이름, 연락처, 메모를 수집·이용하는 데 동의합니다. 정보는 운영진만 확인할 수 있습니다.</span></label>{message && <p className="form-error" role="alert">{message}</p>}<button className="button button-dark submit-button" disabled={busy || activities.length === 0}>{busy ? "신청 중..." : "신청하기 ↗"}</button></form>;
}

export default function ApplyForm({ activities }: { activities: Activity[] }) {
  return <Suspense fallback={<div className="form-card">신청서를 불러오는 중...</div>}><Form activities={activities}/></Suspense>;
}

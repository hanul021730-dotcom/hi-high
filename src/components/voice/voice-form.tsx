"use client";
// SCR-P08 ①~③ 3단계 채팅형 폼 (FN-P16). 단계 전환만 클라이언트, 제출은 Server Action 1개.
// D-09(2026-11-16) 대화방: 묻는 말풍선 옆에 작은 손 마크 프로필(스타일), 선택 버튼은 말풍선에서 한 칸 띄워, 내용은 메신저처럼 입력칸 + 둥근 보내기 버튼.
import Link from "next/link";
import { useActionState, useState } from "react";
import type { ActionResult } from "@/lib/types";

type Scope = "public" | "staff";
type State = ActionResult<{ id: string; scope: Scope }> | null;
type Props = { kinds: readonly { label: string; value: string }[]; action: (prev: State, formData: FormData) => Promise<State> };

const BODY_MAX = 500;

export function VoiceForm({ kinds, action }: Props) {
  const [kind, setKind] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope | null>(null);
  const [body, setBody] = useState("");
  const [done, setDone] = useState<Scope | null>(null);
  const [state, formAction, pending] = useActionState(action, null);
  const [handled, setHandled] = useState<State>(null);

  // 제출 결과가 새로 들어오면 렌더 중에 상태를 정리한다(효과 안 setState 금지 규칙).
  if (state && state !== handled) {
    setHandled(state);
    if (state.ok) {
      setDone(state.data?.scope ?? "staff");
      setKind(null);
      setScope(null);
      setBody("");
    }
  }

  const kindLabel = kinds.find((k) => k.value === kind)?.label ?? kind;
  const error = state && !state.ok ? state.message : null;

  return (
    <form action={formAction} className="voice-chat" aria-label="한마디 남기기">
      <label className="voice-hp" aria-hidden="true">
        웹사이트
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>

      <div className="voice-bubble them">어떤 얘기예요?</div>
      {kind === null ? (
        <div className="voice-options" role="group" aria-label="종류 선택">
          {kinds.map((k) => (
            <button
              key={k.value}
              type="button"
              onClick={() => {
                setKind(k.value);
                setDone(null);
              }}
            >
              {k.label}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className="voice-bubble me" onClick={() => setKind(null)} aria-label={`종류 ${kindLabel}, 바꾸려면 누르세요`}>
          {kindLabel} ✓
        </button>
      )}
      <input type="hidden" name="kind" value={kind ?? ""} />

      {kind !== null && (
        <>
          <div className="voice-bubble them">누가 볼 수 있게 할까요?</div>
          {scope === null ? (
            <div className="voice-options" role="group" aria-label="공개 범위 선택">
              <button type="button" onClick={() => setScope("staff")}>
                운영진만 볼게요
              </button>
              <button type="button" onClick={() => setScope("public")}>
                익명으로 공개해도 돼요
              </button>
            </div>
          ) : (
            <button type="button" className="voice-bubble me" onClick={() => setScope(null)} aria-label="공개 범위, 바꾸려면 누르세요">
              {scope === "public" ? "익명으로 공개해도 돼요" : "운영진만 볼게요"} ✓
            </button>
          )}
          <input type="hidden" name="scope" value={scope ?? ""} />
        </>
      )}

      {kind !== null && scope !== null && (
        <>
          <div className="voice-bubble them">내용을 적어 주세요 (10~{BODY_MAX}자)</div>
          <div className="voice-compose">
            <textarea name="body" value={body} onChange={(e) => setBody(e.target.value.slice(0, BODY_MAX))} rows={5} required minLength={10} maxLength={BODY_MAX} placeholder="편하게 적어 주세요. 이름은 받지 않아요." aria-label="내용" />
            <div className="voice-compose-foot">
              <span>연락처 · 실명은 적지 말아 주세요</span>
              <span aria-live="polite">
                {body.trim().length}/{BODY_MAX}
              </span>
            </div>
            {error && (
              <p className="voice-error" role="alert">
                {error}
              </p>
            )}
            <div className="voice-send">
              <button className="voice-send-btn" type="submit" disabled={pending || body.trim().length < 10} aria-label={pending ? "보내는 중" : "보내기"}>
                <svg viewBox="0 0 20 20" aria-hidden>
                  <path d="M10 15.5v-11M5 9l5-5 5 5" />
                </svg>
              </button>
            </div>
          </div>
        </>
      )}

      {done && kind === null && (
        <>
          <div className="voice-bubble them voice-success" role="status">
            ✔ {done === "public" ? "올렸어요. 전해졌어요." : "운영진에게 전달했어요. 고마워요."}
          </div>
          <div className="voice-done-actions">
            <Link className="button button-dark" href="/voice/wall">
              모두의 한마디 보기
            </Link>
            <button type="button" className="button button-white" onClick={() => setDone(null)}>
              하나 더 남기기
            </button>
          </div>
        </>
      )}
    </form>
  );
}

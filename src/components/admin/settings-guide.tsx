"use client";
// SCR-A03 사이트 설정 길잡이 (BL-54): 맨 위 구간 바로 가기 칩 + 바뀐 칸이 있을 때만 아래에 붙는 저장 줄.
// 칩을 누르면 접힌 칸(<details>)은 펼치고 그 자리로 이동한다. 저장 줄은 같은 폼(id)으로 제출하므로 원래 [변경사항 저장]과 같다.
// 스크립트가 없어도 설정 화면은 그대로 동작한다(칩 · 저장 줄만 안 보임).
import { useEffect, useState } from "react";

type Section = { id: string; label: string };

function countChanges(form: HTMLFormElement): number {
  let n = 0;
  for (const el of Array.from(form.elements)) {
    if (el instanceof HTMLInputElement) {
      if (el.type === "checkbox" || el.type === "radio") {
        if (el.checked !== el.defaultChecked) n++;
      } else if (el.type !== "hidden" && el.type !== "submit" && el.value !== el.defaultValue) n++;
    } else if (el instanceof HTMLTextAreaElement) {
      if (el.value !== el.defaultValue) n++;
    } else if (el instanceof HTMLSelectElement) {
      const initial = Array.from(el.options).find((o) => o.defaultSelected)?.value ?? el.options[0]?.value ?? "";
      if (el.value !== initial) n++;
    }
  }
  return n;
}

/** 바뀐 칸이 있을 때만 보이는 저장 줄. 폼 맨 끝에 두어야 화면 아래에 붙는다(sticky bottom). */
export function SettingsSaveBar({ formId }: { formId: string }) {
  const [changes, setChanges] = useState(0);

  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const update = () => setChanges(countChanges(form));
    const afterReset = () => window.setTimeout(update, 0); // reset 이벤트 뒤에 값이 돌아간다
    // form 속성으로 폼 바깥에 둔 칸(BL-74 링크 칸)도 세려고 문서 전체에서 듣고, 이 폼에 묶인 칸만 반응한다
    const onField = (event: Event) => {
      const t = event.target as { form?: HTMLFormElement | null } | null;
      if (t?.form === form) update();
    };
    document.addEventListener("input", onField);
    document.addEventListener("change", onField);
    form.addEventListener("reset", afterReset);
    return () => {
      document.removeEventListener("input", onField);
      document.removeEventListener("change", onField);
      form.removeEventListener("reset", afterReset);
    };
  }, [formId]);

  return (
    <div className="settings-savebar" data-on={changes > 0 ? "" : undefined} role="status" aria-live="polite">
      <span>{changes > 0 ? `저장 안 한 변경 ${changes}개` : ""}</span>
      {changes > 0 && (
        <span className="settings-savebar-actions">
          <button type="reset" form={formId} className="button button-white">
            되돌리기
          </button>
          <button type="submit" form={formId} className="button button-dark">
            변경사항 저장
          </button>
        </span>
      )}
    </div>
  );
}

/** 맨 위 구간 바로 가기 칩. 접힌 칸은 펼치고 이동한다. */
export function SettingsChips({ sections }: { sections: Section[] }) {
  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (el instanceof HTMLDetailsElement) el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.querySelector<HTMLElement>("summary, h2")?.focus({ preventScroll: true });
  };

  return (
    <nav className="settings-chips" aria-label="설정 구간 바로 가기">
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            onClick={(event) => {
              event.preventDefault();
              go(s.id);
            }}
          >
            {s.label}
          </a>
        ))}
    </nav>
  );
}

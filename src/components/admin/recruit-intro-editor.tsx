"use client";
// FN-A07 사이트 설정 › 모집 안내문(SCR-A07, 2026-11-11): '제목' · '본문' 두 칸 + 공개 모집 페이지와 같은 모양의 미리보기.
// 두 칸 모두 줄바꿈 그대로, 본문은 빈 줄로 문단 구분. 저장은 바깥 설정 <form>이 recruit_title · recruit_text로 보낸다.
import { useState } from "react";
import { RecruitIntroView } from "@/components/recruit/recruit-intro";
import styles from "./recruit-intro-editor.module.css";

export function RecruitIntroEditor({ title: title0, body: body0, legend = true }: { title: string; body: string; legend?: boolean }) {
  const [title, setTitle] = useState(title0);
  const [body, setBody] = useState(body0);
  const empty = !title.trim() && !body.trim();

  return (
    <fieldset className={styles.editor}>
      {legend && <legend>모집 안내문</legend>}
      <p className="muted">
        모집 페이지의 사진 아래, 모집 일정 위에 보여요. 기수마다 바꿔 주세요. 줄바꿈은 그대로 보이고, 본문은 한 줄을 비우면 문단이 나뉘어요. 비워 둔 칸은
        화면에서 빠져요.
      </p>
      <label>
        제목
        <textarea name="recruit_title" value={title} onChange={(e) => setTitle(e.currentTarget.value)} rows={2} maxLength={200} placeholder={"이번 주말,\n하이하이랑 뭐 해요?"} />
      </label>
      <label>
        본문
        <textarea name="recruit_text" value={body} onChange={(e) => setBody(e.currentTarget.value)} rows={5} maxLength={1000} />
      </label>
      <div className={styles.preview} aria-label="모집 안내문 미리보기">
        <p className={styles.previewLabel}>미리보기</p>
        {empty ? <p className="muted">제목과 본문이 모두 비어 있어 모집 페이지에서 이 영역이 빠져요.</p> : <RecruitIntroView title={title} body={body} />}
      </div>
    </fieldset>
  );
}

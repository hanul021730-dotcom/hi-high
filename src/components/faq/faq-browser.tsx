"use client";
// SCR-P10 자주 묻는 질문 (FN-P19, 2026-11-10): 검색 · 카테고리 탭 · 아코디언.
// 검색은 질문과 답변 모두에서(띄어쓰기 · 대소문자 무시). 검색 중에는 전체 카테고리에서 찾고, 탭으로 다시 좁힐 수 있다.
// 답변은 서버에서 나눈 문단 · 링크 조각 그대로(HTML 렌더링 없음).
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import type { AnswerSegment, FaqCategory } from "@/lib/schemas/faq";
import styles from "./faq.module.css";

export type FaqEntry = { id: string; category: FaqCategory; question: string; paragraphs: AnswerSegment[][]; text: string };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");

function Segment({ seg }: { seg: AnswerSegment }) {
  if (seg.kind === "text") return <>{seg.text}</>;
  if (seg.external) {
    return (
      <a href={seg.href} target="_blank" rel="noopener noreferrer">
        {seg.text}
      </a>
    );
  }
  return <Link href={seg.href}>{seg.text}</Link>;
}

function Item({ entry, open, onToggle }: { entry: FaqEntry; open: boolean; onToggle: () => void }) {
  const base = useId();
  return (
    <li className={styles.item} data-open={open || undefined}>
      <h3 className={styles.q}>
        <button type="button" id={`${base}-q`} aria-expanded={open} aria-controls={`${base}-a`} onClick={onToggle}>
          <span>{entry.question}</span>
          <i className={styles.icon} aria-hidden />
        </button>
      </h3>
      <div id={`${base}-a`} role="region" aria-labelledby={`${base}-q`} className={styles.a} inert={!open}>
        <div className={styles.aInner}>
          {entry.paragraphs.map((segments, p) => (
            <p key={p}>
              {segments.map((seg, s) => (
                <Segment key={s} seg={seg} />
              ))}
            </p>
          ))}
        </div>
      </div>
    </li>
  );
}

export function FaqBrowser({ entries, categories }: { entries: FaqEntry[]; categories: FaqCategory[] }) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<FaqCategory | null>(categories[0] ?? null);
  const [searchPick, setSearchPick] = useState<FaqCategory | null>(null); // 검색 중 좁힌 카테고리(없으면 전체)
  const [open, setOpen] = useState<Set<string>>(new Set());
  const q = norm(query);
  const searching = q.length > 0;

  const matches = useMemo(() => (searching ? entries.filter((e) => norm(e.question).includes(q) || norm(e.text).includes(q)) : entries), [entries, q, searching]);
  const count = (c: FaqCategory) => matches.filter((e) => e.category === c).length;
  const active = searching ? searchPick : picked;
  const shown = categories.filter((c) => (active ? c === active : true)).map((c) => ({ category: c, items: matches.filter((e) => e.category === c) })).filter((g) => g.items.length > 0);
  const total = shown.reduce((n, g) => n + g.items.length, 0);
  const multi = categories.length > 1;

  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className={styles.browser}>
      <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="faq-search" className={styles.srOnly}>
          자주 묻는 질문 검색
        </label>
        <svg className={styles.searchIcon} viewBox="0 0 24 24" aria-hidden>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 20 20" />
        </svg>
        <input
          id="faq-search"
          type="search"
          value={query}
          placeholder="궁금한 내용을 검색해 보세요"
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchPick(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && query) {
              e.preventDefault();
              setQuery("");
            }
          }}
        />
        {query && (
          <button type="button" className={styles.clear} onClick={() => setQuery("")}>
            지우기
          </button>
        )}
      </form>

      {multi && (
        <div className={styles.tabs} role="group" aria-label="질문 분류">
          {searching && (
            <button type="button" className={styles.tab} aria-pressed={searchPick === null} onClick={() => setSearchPick(null)}>
              전체 <span>{matches.length}</span>
            </button>
          )}
          {categories.map((c) => {
            const n = searching ? count(c) : entries.filter((e) => e.category === c).length;
            const on = active === c;
            return (
              <button
                key={c}
                type="button"
                className={styles.tab}
                aria-pressed={on}
                disabled={searching && n === 0}
                onClick={() => (searching ? setSearchPick(on ? null : c) : setPicked(c))}
              >
                {c} <span>{n}</span>
              </button>
            );
          })}
        </div>
      )}

      <p className={styles.srOnly} aria-live="polite">
        {searching ? (total ? `검색 결과 ${total}개` : "검색 결과가 없어요") : ""}
      </p>

      {searching && total === 0 ? (
        <div className={styles.none}>
          <p>
            ‘{query.trim()}’에 맞는 질문을 찾지 못했어요.
            <br />
            다른 말로 검색하거나 전체 질문을 둘러보세요.
          </p>
          <button type="button" className={styles.clear} onClick={() => setQuery("")}>
            검색어 지우기
          </button>
        </div>
      ) : (
        shown.map((g) => (
          <section key={g.category} className={styles.group} aria-label={`${g.category} 질문`}>
            {multi && (
              <h2 className={styles.groupTitle}>
                {g.category}
                {searching && <span> {g.items.length}</span>}
              </h2>
            )}
            <ul className={styles.list}>
              {g.items.map((e) => (
                <Item key={e.id} entry={e} open={open.has(e.id)} onToggle={() => toggle(e.id)} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

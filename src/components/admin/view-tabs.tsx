// 운영진 화면 탭 (BL-55): 한 화면 안의 "목록 · 수정"과 "새로 추가"를 스크롤 대신 탭으로 나눈다.
// 주소(?view=)로 나누는 서버 컴포넌트라 클라이언트 스크립트가 없고, 새로고침 · 뒤로 가기에도 그 탭이 유지된다.
// 저장(추가)하면 액션이 기본 주소로 돌아가므로 결과는 "목록" 탭에서 바로 보인다.
import Link from "next/link";

export type ViewTab = { key: string; label: string; count?: number };

/** base: 화면 주소, current: 지금 탭 key, keep: 탭을 바꿔도 남길 쿼리(예: 임원진 기수) */
export function AdminViewTabs({ base, current, tabs, keep = {} }: { base: string; current: string; tabs: ViewTab[]; keep?: Record<string, string | undefined> }) {
  const hrefOf = (key: string, first: boolean) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(keep)) if (v) q.set(k, v);
    if (!first) q.set("view", key);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  return (
    <nav className="admin-view-tabs" aria-label="보기 고르기">
      {tabs.map((tab, i) => (
        <Link key={tab.key} href={hrefOf(tab.key, i === 0)} aria-current={tab.key === current ? "page" : undefined}>
          {tab.label}
          {tab.count !== undefined && <span className="admin-view-count">{tab.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** ?view= 값 → 탭 key. 모르는 값이면 첫 탭(목록) */
export function pickView<T extends string>(value: string | undefined, keys: readonly T[]): T {
  return keys.includes(value as T) ? (value as T) : keys[0]!;
}

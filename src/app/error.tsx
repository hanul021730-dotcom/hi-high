"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="container state-page"><p className="eyebrow">TRY AGAIN</p><h1>잠시 후 다시 시도해 주세요.</h1><p>페이지를 불러오지 못했습니다.</p><button className="landing-primary-link" type="button" onClick={() => reset()}>다시 불러오기</button></main>;
}

import Link from "next/link";

export default function NotFound() {
  return <main className="container state-page"><p className="eyebrow">PAGE NOT FOUND</p><h1>찾는 페이지가 없어요.</h1><p>주소를 다시 확인하거나 하이하이의 활동을 둘러보세요.</p><div><Link className="landing-primary-link" href="/">첫 화면으로</Link><Link className="landing-secondary-link" href="/activities">활동 보러 가기 →</Link></div></main>;
}

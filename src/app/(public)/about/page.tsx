// SCR-P02 동아리 소개: 2026-11-13 화면을 없앴다(첫 화면이 소개 · 부서 · 후기를 모두 담는다).
// 예전 주소로 들어온 사람은 첫 화면으로 보낸다.
import { permanentRedirect } from "next/navigation";

export default function About() {
  permanentRedirect("/");
}

// 지난 기수(12기, 2026-08-01 ~ 2026-12-26) 활동 고정 사본.
// 옛 복제 신청 사이트(d1uxffzku5enxk)의 활동을 2026-12-09에 한 번 내려받아 제목 · 날짜 · 시간 · 장소 · 종류만 남겼다(신청자 정보 없음).
// 옛 사이트를 정리해도 홍보 사이트 일정(캘린더 · 로드맵)에 계속 남는다. 취소된 활동 2개와 시험용 활동 1개는 뺐다.
// 2026-12-10 추가: 12월 활동 4개(볼링 · 유기견 보호소 · 일일산타 · 종강총회)는 옛 복제본에 없어 임원진 활동 관리 화면의 내용을 손으로 옮겼다(id 는 ARCH-날짜-번호).
// 13기부터의 활동은 새 신청 사이트(apply.hi-high.kr)의 GET /reader/activities 에서 읽는다(src/lib/hihigh.ts).
import type { ScheduleItem } from "@/lib/schemas/schedule";

export const archivedSchedule: readonly ScheduleItem[] = [
  { id: "ACT-20260801-69D66A", title: "🎲보드게임카페 + 맛집 버킷🎲", date: "2026-08-01", startTime: null, place: null, kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20260829-B0123F", title: "🎯🔫 레이저건 서바이벌 버킷 🔫🎯", date: "2026-08-29", startTime: null, place: null, kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20260831-5D0646", title: "🌈반포 한강 공원 버킷🌈", date: "2026-08-31", startTime: null, place: null, kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20260905-925B67", title: "🌈📚✨ 엔믹스 5조 개강 첫주 버킷 ✨🥓🎲", date: "2026-09-05", startTime: null, place: null, kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20260905-9C57D4", title: "🎆🍻 강북 백맥축제 행사 봉사 🍻🎇", date: "2026-09-05", startTime: null, place: null, kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20260911-618451", title: "🌳🧩 서울숲 정원여행 퀴즈 봉사 🧩🌳", date: "2026-09-11", startTime: null, place: null, kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20260911-7B8A1B", title: "🌈🌸리트라이 반포 한강 버킷🫧🌈", date: "2026-09-11", startTime: null, place: null, kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20260919-1F3DFC", title: "🎆🍂하이하이 12기 MT🍂🎆", date: "2026-09-19", startTime: null, place: null, kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20260923-22BC7D", title: "🥐💃혜화 연극&맛집 버킷🍚🎭", date: "2026-09-23", startTime: null, place: null, kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20260930-07F1DF", title: "🧡🐘 동국대 축제 버킷 🐘🧡", date: "2026-09-30", startTime: null, place: null, kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20260930-43C3A5", title: "📖 한국점자도서관 비대면 입력 봉사 📖", date: "2026-09-30", startTime: null, place: null, kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20261002-B69D1E", title: "🌿 등촌마을 플로깅 봉사 🌿", date: "2026-10-02", startTime: "15:00", place: "등촌1종합사회복지관", kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20261003-8C903B", title: "🌾 2026 하이하이 농민학생교류활동 (농활) 🌾", date: "2026-10-03", startTime: "08:00", place: "강원 횡성군", kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20261005-C71105", title: "💕🎢 롯데월드 교복 나들이 버킷 🎠🍦", date: "2026-10-05", startTime: "15:30", place: "잠실역 4번 출구", kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20261010-3E67D8", title: "🎆중랑용마폭포 축제 봉사🎆", date: "2026-10-10", startTime: "16:00", place: "중랑용마폭포", kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20261031-C1E8E6", title: "🎃👻 할로윈 파티 버킷 🍪🏠", date: "2026-10-31", startTime: "19:00", place: "홍대 파티룸 루프탑 아지트로 2호점", kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20261107-CF56F0", title: "🍞 제과제빵 봉사 오후(14-18시)!! 🍞", date: "2026-11-07", startTime: null, place: null, kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20261107-D74EB4", title: "🍞☀️ 제과제빵 봉사 오전(10-14시) ☀️🍞", date: "2026-11-07", startTime: null, place: null, kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20261108-6ACE33", title: "🍺⚽️하이하이 일일호프🍻🏅", date: "2026-11-08", startTime: null, place: null, kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20261110-2963C8", title: "🍁🍂 단풍구경 & 복소사 버킷 🍹🧺", date: "2026-11-10", startTime: null, place: null, kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20261121-25A836", title: "🥘🍻광장시장 털기 버킷🛒🍤", date: "2026-11-21", startTime: "16:00", place: "광장시장", kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20261121-C606B0", title: "🎉2026 청년정책페스타 행사 봉사🎉", date: "2026-11-21", startTime: "15:30", place: "관악청년청", kind: "봉사", recruiting: null, term: 12 },
  { id: "0eceb402f89ac151", title: "🍺🍝 혜화 낙산공원 야경 보기 버킷 🌃💫", date: "2026-11-22", startTime: "17:00", place: "혜화(집결 장소는 추후 공지)", kind: "버킷", recruiting: null, term: 12 },
  { id: "ACT-20261122-05C26C", title: "🔥2026 사랑의 연탄 나눔 봉사자 모집🔥", date: "2026-11-22", startTime: "10:00", place: "구룡마을", kind: "봉사", recruiting: null, term: 12 },
  { id: "ACT-20261128-0F33DA", title: "🐟🍺 노량진 제철 대방어 버킷 🍣", date: "2026-11-28", startTime: "17:30", place: "노량진수산시장", kind: "버킷", recruiting: null, term: 12 },
  { id: "ARCH-20261202-01", title: "🎳🔥 볼링 한판 승부 버킷 🎳🏆", date: "2026-12-02", startTime: "17:30", place: "동묘앞역", kind: "버킷", recruiting: null, term: 12 },
  { id: "ARCH-20261221-01", title: "🐶 유기견 보호소 환경 개선 및 산책·교감 봉사 🐾", date: "2026-12-21", startTime: "13:00", place: "남양주 부근 유기견 보호소", kind: "봉사", recruiting: null, term: 12 },
  { id: "ARCH-20261223-01", title: "🎅 2026 아름드리 일일산타 봉사자 모집 🎄", date: "2026-12-23", startTime: "23:49", place: "합정역", kind: "봉사", recruiting: null, term: 12 },
  { id: "ARCH-20261226-01", title: "🎓 하이하이 12기 종강총회 🎉", date: "2026-12-26", startTime: "18:00", place: "신촌", kind: "버킷", recruiting: null, term: 12 },
];

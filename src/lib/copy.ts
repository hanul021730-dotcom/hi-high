// 공용 문구 (화면설계서 7장). 해요체 · 짧게.
export const COPY = {
  // D-04(2026-11-16): 푸터 손 마크에 숨긴 만든 사람 표시
  madeByLabel: "이 사이트를 만든 사람 보기",
  madeByLead: "이 사이트는",
  madeByNames: "10기 유승연 · 11기 김성현",
  madeByTail: "이 만들었어요",
  emptyActivities: "아직 공개된 활동이 없어요",
  emptyActivitiesHint: "부서장이 활동을 제출하고 운영진이 공개하면 여기에 나와요.",
  noMatchActivities: "조건에 맞는 활동이 없어요",
  noMatchActivitiesHint: "다른 부서나 연도를 골라 보세요.",
  resetFilter: "필터 초기화",
  scheduleFailed: "일정을 불러오지 못했어요",
  scheduleFailedHint: "신청 사이트에서 바로 확인할 수 있어요.",
  emptySchedule: "다가오는 일정이 없어요",
  faqAnswerPending: "답변을 준비하고 있어요. 조금만 기다려 주세요.",
  loginFailed: "비밀번호가 맞지 않아요. 회장에게 확인해 주세요.",
  authNotConfigured: "운영진 비밀번호가 아직 설정되지 않았어요. 환경변수를 먼저 넣어 주세요.",
  seedBanner: "예시 데이터로 표시 중이에요. 시트를 연결하면 실제 내용이 나와요.",
  notFoundTitle: "페이지를 찾지 못했어요",
  notFoundHint: "주소가 바뀌었거나 비공개로 전환된 활동일 수 있어요.",
  errorTitle: "문제가 생겼어요",
  errorHint: "잠시 후 다시 시도해 주세요. 계속 그러면 운영진에게 알려 주세요.",
  voiceOff: "지금은 한마디를 받지 않아요.",
  noticesOff: "지금은 공지사항을 운영하지 않아요.",
  emptyNotices: "아직 올라온 공지가 없어요",
  emptyNoticesHint: "새 소식이 생기면 여기에 올릴게요.",
  linkCopied: "링크를 복사했어요",
  linkCopyFailed: "복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요.",
  emptyVoices: "아직 올라온 한마디가 없어요",
  emptyVoicesHint: "첫 한마디를 남겨 보세요.",
} as const;

// 홈 부서 소개 책(SCR-P01)의 부서별 역할. 운영진이 정리한 부서 소개 글을 해요체로 옮김.
/** SCR-P07 모집 페이지 '이런 분들을 환영해요'(안내 · 일정 아래, BL-77 → BL-81에서 홈에서 옮김). 1 · 2번은 성현 요청 문구, 3 · 4번은 초안 — 운영진이 고친다. */
export const WELCOME = {
  eyebrow: "Who We Welcome",
  title: "이런 분들을 환영해요",
  items: [
    { title: "봉사도, 문화 활동도 함께 즐기고 싶은 분", body: "봉사 활동과 함께 버킷 · 문화 활동도 즐기며 같이 웃는 시간을 만들어요." },
    { title: "다른 학교 대학생들과 교류하고 싶은 분", body: "서울 · 수도권 여러 대학의 친구들과 한 팀이 되어 활동해요." },
    { title: "꾸준히 의미 있는 시간을 쌓고 싶은 분", body: "작은 실천이라도 기수 내내 함께 이어 가요. 봉사 시간도 1365로 차곡차곡 남아요." },
    { title: "기획 · 콘텐츠 만들기에 관심 있는 분", body: "활동을 직접 기획하고, 카드뉴스와 기록으로 우리의 이야기를 알려요." },
  ],
} as const;

/** SCR-P01 '하이하이만의 차별점'(환영 목록 다음, 부서 소개 바로 앞, BL-80). 제목은 성현 요청, 설명은 초안 — 운영진이 고친다.
 *  그림은 신청 사이트 시험용 화면(예시 데이터, 실제 부원 정보 없음)을 캡처한 것: public/images/apply-system-apply.webp(활동 신청) · apply-system-calendar.webp(캘린더) */
export const STRENGTHS = {
  eyebrow: "Why HI-HIGH",
  title: "하이하이만의 차별점",
  items: [
    {
      title: "체계적인 활동 신청 관리 시스템",
      body: "하이하이 전용 신청 사이트에서 봉사 · 버킷을 골라 바로 신청해요. 남은 자리와 내 활동 기록까지 한곳에서 확인할 수 있어요.",
      image: { src: "/images/apply-system-apply.webp", width: 1980, height: 1430, alt: "하이하이 활동 신청 화면: 봉사 · 버킷 활동 카드마다 날짜 · 장소 · 남은 자리와 [활동 신청하기] 버튼" },
    },
    {
      title: "매주 열리는 봉사 · 버킷 활동",
      body: "매주 새로운 봉사와 버킷이 열려요. 달력에서 일정을 보고 시간이 맞는 활동에 편하게 참여하면 돼요.",
      image: { src: "/images/apply-system-calendar.webp", width: 2000, height: 1300, alt: "한 달 달력에 매주 봉사 · 버킷 활동이 잡혀 있는 하이하이 일정 화면" },
    },
    {
      title: "타 대학생과 교류하는 다양한 프로그램",
      body: "여러 학교 학생들이 함께하는 동아리라 친목조\u00a0·\u00a0버킷\u00a0·\u00a0봉사를 하며 자연스럽게 친해져요.",
      // 사진 준비 중(BL-82): 친목조 인생네컷을 모자이크해서 넣을 자리. 넣을 때 null 대신 { src, width, height, alt }
      image: null,
    },
    {
      title: "나의 성장을 실시간으로 확인할 수 있어요",
      body: "내가 참여한 활동들을 한눈에 확인하고, 활동 횟수에 따라 성장하는 나만의 하이새를 키울 수 있답니다.",
      image: { src: "/images/apply-system-mybird.webp", width: 1040, height: 672, alt: "신청 사이트 나의 활동 화면: 왕관과 목도리를 한 꽥꽥이가 청소년 단계, 어른까지 1회 남았다는 성장 표시" },
    },
  ],
} as const;

export const DEPT_STORY = {
  봉사부: {
    english: "Volunteer Team",
    role: "부원들과 조를 짜서 봉사를 기획해요. 1365 · VMS에서 봉사를 골라 함께 가기도 하고, 직접 기획하고 주최하기도 해요.",
    highlights: ["어린이집 산타 봉사", "제과 · 제빵 봉사", "1365 · VMS 봉사"],
    perk: "농활처럼 인기 있는 봉사에 선착순 없이 미리 이름을 올릴 수 있어요.",
  },
  문화부: {
    english: "Culture & Bucket List",
    role: "부원들과 조를 짜서 버킷을 기획해요. 가벼운 모임부터 여행까지, 하고 싶었던 걸 같이 해요.",
    highlights: ["볼링", "을지로 모임", "월미도 당일치기 여행"],
    perk: "일일호프 · 할로윈 파티처럼 인기 있는 버킷에 선착순 없이 미리 이름을 올릴 수 있어요.",
  },
  홍보부: {
    english: "Press & Promotion",
    role: "홍보팀과 기자단으로 나뉘어 카페 · 인스타그램 관리, 카드뉴스 제작, 활동 촬영을 맡아요. 홍보팀은 홍보물을 만들고, 기자단은 현장을 찍어요.",
    highlights: ["카드뉴스 제작", "인스타그램 · 카페 관리", "활동 촬영"],
    perk: "활동을 기록하려고 봉사 · 버킷에 우선 참여해요. 선착순 없이 미리 이름을 올릴 수 있어요.",
  },
} as const;

/** 다음 모집 소식: 카카오톡 채널 친구 추가 안내(SCR-P01 마지막 화면 · SCR-P07 비모집 화면이 같이 쓴다). 공지 발송은 운영진이 채널 관리자센터에서. */
/** SCR-P10 FAQ 맨 아래 문의 안내(2026-11-23). 링크는 설정값 kakao_channel_url(모집 화면 · 홈과 같은 채널). */
export const FAQ_CONTACT_COPY = {
  title: "더 궁금한 점이 있나요?",
  description: "여기서 답을 찾지 못했다면 하이하이 카카오톡 채널로 편하게 문의해 주세요.",
  button: "카카오톡 채널 바로가기",
} as const;

export const KAKAO_CHANNEL_COPY = {
  title: "다음 모집 소식, 카카오톡으로 받아보세요",
  description: "하이하이 채널을 친구 추가해 두시면 모집이 시작될 때 카톡으로 알려드려요.",
  button: "카카오톡 채널 추가하기",
} as const;

// 시트가 연결되지 않았을 때(CI · 첫 배포 · 환경변수 없는 로컬) 보여주는 예시 데이터.
// 실제 운영 값은 전부 스프레드시트 club-data에 있다(DSGN-02). 여기 값을 운영 데이터로 쓰지 않는다.
import type { AdminActivity } from "./schemas/activity";
import type { FaqItem } from "./schemas/faq";
import type { SiteConfig } from "./schemas/config";
import type { HistoryItem, LedgerEntry, Staff, TemplateItem } from "./schemas/others";
import type { ScheduleItem } from "./schemas/schedule";
import type { Voice } from "./schemas/voice";

export const seedConfig: SiteConfig = {
  club_name: "HI-HIGH",
  banner_title: "함께하면, 더 높이 닿을 수 있어요.",
  banner_subtitle: "서로 하이파이브하는 봉사 동아리",
  banner_file_id: "",
  member_count: 170,
  founded_year: 2009,
  notice_on: false,
  notice_text: "11/15(토) 하반기 총회 안내",
  notice_url: "",
  mvp_month: "2026-10",
  mvp_name: "홍길동",
  mvp_dept: "봉사부",
  mvp_reason: "한 달 동안 봉사 4회 참여",
  apply_url: "https://dqdah6kfngwp0.cloudfront.net/",
  instagram_url: "https://www.instagram.com/hihigh__official/",
  contact_email: "hihigh0909@naver.com",
  finance_on: true,
  current_term: 18,
  about_text:
    "하이하이는 작은 실천을 함께 이어 가는 봉사 동아리입니다. 기획하고, 만들고, 참여하며 우리가 사는 곳에 다정한 변화를 남깁니다.\n\n홍보부 · 문화부 · 봉사부 세 부서가 각자의 재능으로 활동을 만들고, 그 기록을 이 사이트에 남깁니다.",
  dept_promo_desc: "카드뉴스 · SNS 운영으로 하이하이의 이야기를 전해요.",
  dept_culture_desc: "버킷 활동 · 행사 기획으로 함께하는 순간을 만들어요.",
  dept_volunteer_desc: "정기 · 외부 봉사로 우리 동네에 다정한 변화를 남겨요.",
  recruit_on: false,
  recruit_term: "19",
  recruit_period: "",
  recruit_text: "",
  recruit_form_url: "",
  recruit_file_url: "",
  recruit_next_notice: "다음 지원서 접수: 2027년 3월 첫째 주 예정",
  voice_on: true,
};

export const seedActivities: AdminActivity[] = [
  {
    id: "A-20261024-1a2b",
    dept: "홍보부",
    type: "카드뉴스",
    title: "10월 카드뉴스",
    date: "2026-10-24",
    author: "김OO",
    coverFileName: null,
    coverFileId: null,
    instagramUrl: "https://www.instagram.com/p/DfEBHUCAbPd/",
    participants: 3,
    body: "10월 한 달 동안의 활동을 카드뉴스로 정리했어요.\n\n봉사부의 플로깅, 문화부의 가을 소풍 이야기를 담았습니다.",
    folderId: "seed-folder-promo",
    createdAt: "2026-10-25 21:00",
    updatedAt: "",
    source: "manual",
    published: true,
    deleted: false,
    note: "",
    folderUrl: "",
  },
  {
    id: "A-20261002-7f3a",
    dept: "봉사부",
    type: "봉사",
    title: "등촌마을 플로깅 봉사",
    date: "2026-10-02",
    author: "이OO",
    coverFileName: null,
    coverFileId: null,
    instagramUrl: null,
    participants: 12,
    body: "비 온 다음 날이라 길이 미끄러웠지만 12명이 모여 두 시간 동안 쓰레기 봉투 8개를 채웠어요.\n\n다음 달에는 하천 쪽으로 가 보기로 했습니다.",
    folderId: "seed-folder-volunteer",
    createdAt: "2026-10-03 21:14",
    updatedAt: "",
    source: "manual",
    published: true,
    deleted: false,
    note: "",
    folderUrl: "",
  },
  {
    id: "A-20260905-c0de",
    dept: "문화부",
    type: "버킷",
    title: "가을 소풍 버킷",
    date: "2026-09-05",
    author: "박OO",
    coverFileName: null,
    coverFileId: null,
    instagramUrl: null,
    participants: 20,
    body: "",
    folderId: "seed-folder-culture",
    createdAt: "2026-09-06 10:00",
    updatedAt: "",
    source: "manual",
    published: false,
    deleted: false,
    note: "후기 보완 필요",
    folderUrl: "",
  },
];

export const seedStaff: Staff[] = [
  { id: "S-018-01", term: 18, name: "김OO", role: "회장", dept: "공통", photoFileId: null, intro: "즐겁게 봉사해요", order: 1 },
  { id: "S-018-02", term: 18, name: "이OO", role: "부회장", dept: "공통", photoFileId: null, intro: "", order: 2 },
  { id: "S-018-03", term: 18, name: "박OO", role: "총무", dept: "공통", photoFileId: null, intro: "", order: 3 },
  { id: "S-018-04", term: 18, name: "최OO", role: "봉사부장", dept: "봉사부", photoFileId: null, intro: "", order: 4 },
  { id: "S-017-01", term: 17, name: "정OO", role: "회장", dept: "공통", photoFileId: null, intro: "", order: 1 },
];

export const seedHistory: HistoryItem[] = [
  { id: "H-001", year: 2009, month: 3, title: "HI-HIGH 창립", description: "", order: 1 },
  { id: "H-002", year: 2026, month: 7, title: "활동 아카이브 시작", description: "구글 드라이브에 활동 사진을 모으기 시작", order: 2 },
];

export const seedLedger: LedgerEntry[] = [
  {
    month: "2026-10",
    income: 3180106,
    expense: 1801470,
    balance: 3107447,
    reportText: "10월 회비 정산 안내입니다.\n\n수입 3,180,106원 · 지출 1,801,470원 · 월말 잔액 3,107,447원.\n주요 지출: 플로깅 물품 구입, 가을 소풍 간식.",
    updatedAt: "2026-11-01 09:00",
    author: "18기 총무",
  },
];

export const seedTemplates: TemplateItem[] = [
  { id: "T-001", category: "운영", title: "회의록", description: "매주 운영진 회의", kind: "doc", url: "https://docs.google.com/", copyUrl: null, ownerDept: "회장", order: 1 },
  { id: "T-002", category: "회계", title: "모임통장 정산 프로그램", description: "월말 정산 → 공지문 생성", kind: "link", url: "https://example.com/", copyUrl: null, ownerDept: "총무", order: 2 },
  { id: "T-003", category: "에이전트", title: "월말 MVP 양식", description: "Claude에게 붙여넣는 프롬프트", kind: "doc", url: "https://docs.google.com/", copyUrl: null, ownerDept: "회장", order: 3 },
  { id: "T-004", category: "양식", title: "활동 제출 폼", description: "부서장이 활동 후기 · 사진을 올리는 구글폼", kind: "form", url: "https://forms.gle/", copyUrl: null, ownerDept: "", order: 4 },
  { id: "T-005", category: "인수인계", title: "운영진 인수인계 문서", description: "기수별 할 일 · 계정 · 연락처 정리", kind: "doc", url: "https://docs.google.com/", copyUrl: null, ownerDept: "", order: 5 },
];

/** 예시 데이터 모드의 FAQ(지원자 관점 9문항, 답은 자리만 — 지원서 확인 후 시트 Faq 탭에서 채운다). */
export const seedFaq: FaqItem[] = [
  { id: "F-001", question: "누가 지원할 수 있나요?", answer: "[지원서 확인 후 채움]", order: 1 },
  { id: "F-002", question: "활동은 얼마나 자주 하나요? 요일이 정해져 있나요?", answer: "[지원서 확인 후 채움]", order: 2 },
  { id: "F-003", question: "회비가 있나요? 얼마인가요?", answer: "[지원서 확인 후 채움]\n\n회비 사용 내역은 /finance 에서 볼 수 있어요.", order: 3 },
  { id: "F-004", question: "부서는 어떻게 정해지나요? (봉사부 · 문화부 · 홍보부)", answer: "[지원서 확인 후 채움]", order: 4 },
  { id: "F-005", question: "면접은 어떻게 진행되나요?", answer: "[지원서 확인 후 채움]", order: 5 },
  { id: "F-006", question: "합격 발표는 언제, 어디서 하나요?", answer: "[지원서 확인 후 채움]", order: 6 },
  { id: "F-007", question: "활동 신청은 어떻게 하나요?", answer: "사이트 위쪽의 ‘활동 신청’ 버튼을 누르면 활동 신청 사이트로 이동해요. /apply 로 들어가도 같아요.", order: 7 },
  { id: "F-008", question: "활동 사진이 사이트에 올라가나요?", answer: "게시 동의를 받은 사진만 올려요. 내리고 싶으면 /privacy 에 적힌 대로 요청해 주세요.", order: 8 },
  { id: "F-009", question: "중간에 그만둘 수 있나요?", answer: "[지원서 확인 후 채움]", order: 9 },
];

/** 시트에 Faq 탭이 아직 없을 때 보여 주는 기존 6문항(탭을 만들기 전에 배포돼도 /faq가 비지 않게). */
export const legacyFaq: FaqItem[] = [
  { id: "L-001", question: "하이하이는 어떤 동아리인가요?", answer: "함께 봉사하고, 각자의 재능으로 좋은 변화를 만들어 가는 동아리예요. 자세한 소개는 /about 과 /executives 에서 볼 수 있어요.", order: 1 },
  { id: "L-002", question: "예정된 활동은 어디에서 확인하나요?", answer: "/schedule 에서 이달의 활동을, /activities 에서 지난 활동의 사진과 후기를 볼 수 있어요.", order: 2 },
  { id: "L-003", question: "활동은 어떻게 신청하나요?", answer: "사이트의 ‘활동 신청’ 버튼을 누르면 신청 사이트로 이동해요. 모집 조건과 정원은 그곳에서 확인할 수 있어요. /apply 로 들어가도 같아요.", order: 3 },
  { id: "L-004", question: "처음 참여할 때 준비할 것이 있나요?", answer: "활동마다 준비물과 장소가 달라요. 참여하려는 활동의 안내를 먼저 확인해 주세요. 세부 내용은 운영진이 확정하는 대로 신청 사이트에 올라와요.", order: 4 },
  { id: "L-005", question: "회비는 어떻게 쓰이나요?", answer: "월별 수입 · 지출 · 잔액은 /finance 에서 볼 수 있어요. 아직 공개 전이면 문의 이메일로 물어봐 주세요.", order: 5 },
  { id: "L-006", question: "사진이나 글을 내려 달라고 할 수 있나요?", answer: "네. /privacy 에 적힌 대로 요청하면 24시간 안에 비공개로 바꿔요.", order: 6 },
];

export const seedSchedule: ScheduleItem[] = [
  { id: "ACT-20261108-A1", title: "보육원 운동회", date: "2026-11-08", startTime: "10:00", place: "강북 보육원", kind: "봉사", recruiting: true },
  { id: "ACT-20261115-B2", title: "하반기 총회", date: "2026-11-15", startTime: "18:00", place: "학생회관", kind: "버킷", recruiting: true },
  { id: "ACT-20261122-C3", title: "플로깅", date: "2026-11-22", startTime: "14:00", place: "등촌마을", kind: "봉사", recruiting: false },
];

export const seedVoices: Voice[] = [
  { id: "V-20261003-9c2e", createdAt: "2026-10-03 21:14", kind: "칭찬", scope: "public", body: "지난주 플로깅 때 비 맞으면서도 끝까지 함께해 준 봉사부 모두 고마워요. 덕분에 끝까지 할 수 있었어요.", hidden: false, note: "", month: "2026-10" },
  { id: "V-20261001-4f1a", createdAt: "2026-10-01 09:02", kind: "건의", scope: "public", body: "총회 공지는 일주일 전에 올려 주면 일정 조정이 훨씬 편할 것 같아요.", hidden: false, note: "", month: "2026-10" },
  { id: "V-20260928-b7d3", createdAt: "2026-09-28 18:40", kind: "불편한 일", scope: "staff", body: "회식 자리에서 늦게 온 사람한테 벌주 분위기가 있었는데, 다음엔 안 했으면 좋겠어요.", hidden: false, note: "10/15 회의에서 논의", month: "2026-09" },
  { id: "V-20260920-1e2f", createdAt: "2026-09-20 12:11", kind: "봉사/버킷 후기", scope: "public", body: "보육원 운동회 준비하면서 아이들이 먼저 이름 불러 줘서 뭉클했어요. 다음에도 꼭 가고 싶어요.", hidden: false, note: "", month: "2026-09" },
];


// 시트가 연결되지 않았을 때(CI · 첫 배포 · 환경변수 없는 로컬) 보여주는 예시 데이터.
// 실제 운영 값은 전부 스프레드시트 club-data에 있다(DSGN-02). 여기 값을 운영 데이터로 쓰지 않는다.
import type { Applicant } from "./schemas/applicant";
import type { AdminActivity } from "./schemas/activity";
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
  recruit_schedule: "서류 접수|3/2(월)~3/13(금)\n서류 발표|3/16(월)\n면접|3/18(수)~3/20(금)\n최종 발표|3/23(월)",
  recruit_notify_email: "hihigh0909@naver.com",
  recruit_folder_id: "",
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

/** 예시 데이터 모드의 지원자(운영진 화면 미리보기용). 실제 제출은 시트 연결 후에만 된다. */
export const seedApplicants: Applicant[] = [
  { id: "P-20270302-7f3a", submittedAt: "2027-03-02 21:14", term: "19", name: "홍길동", contact: "010-1234-5678", fileId: "", fileUrl: "https://drive.google.com/", status: "received", note: "", purged: false },
  { id: "P-20270303-1b2c", submittedAt: "2027-03-03 09:40", term: "19", name: "김하이", contact: "010-2345-6789", fileId: "", fileUrl: "https://drive.google.com/", status: "reviewed", note: "면접 3/18 14:00", purged: false },
  { id: "P-20260305-9e0d", submittedAt: "2026-03-05 18:02", term: "18", name: "", contact: "", fileId: "", fileUrl: "", status: "done", note: "", purged: true },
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


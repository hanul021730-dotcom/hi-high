// 시트가 연결되지 않았을 때(CI · 첫 배포 · 환경변수 없는 로컬) 보여주는 예시 데이터.
// 실제 운영 값은 전부 스프레드시트 club-data에 있다(DSGN-02). 여기 값을 운영 데이터로 쓰지 않는다.
import { toExcerpt } from "./format";
import type { Applicant } from "./schemas/applicant";
import type { AdminActivity } from "./schemas/activity";
import type { FaqItem } from "./schemas/faq";
import { RECRUIT_BODY_DEFAULT, RECRUIT_TITLE_DEFAULT, type SiteConfig } from "./schemas/config";
import type { Notice } from "./schemas/notice";
import type { InsightDay, InsightPost } from "./schemas/insights";
import type { HistoryItem, LedgerEntry, Staff, TemplateItem } from "./schemas/others";
import type { ScheduleItem } from "./schemas/schedule";
import type { Review } from "./schemas/review";
import type { Voice } from "./schemas/voice";

export const seedConfig: SiteConfig = {
  club_name: "HI-HIGH",
  banner_title: "함께하면, 더 높이 닿을 수 있어요.",
  banner_subtitle: "서로 하이파이브하는 봉사 동아리",
  banner_file_id: "",
  member_count: 170,
  total_member_count: "", // 비우면 기수별 인원 합계
  term_member_counts: "38, 57, 97, 85, 95, 107, 131, 133, 138, 144, 156, 170",
  founded_year: 2021,
  apply_url: "https://d1uxffzku5enxk.cloudfront.net/",
  instagram_url: "https://www.instagram.com/hihigh__official/",
  contact_email: "hihigh0909@naver.com",
  cafe_url: "https://cafe.naver.com/skybluej7n94",
  finance_on: true,
  current_term: 12,
  about_text:
    "하이하이는 작은 실천을 함께 이어 가는 봉사 동아리입니다. 기획하고, 만들고, 참여하며 우리가 사는 곳에 다정한 변화를 남깁니다.\n\n홍보부 · 문화부 · 봉사부 세 부서가 각자의 재능으로 활동을 만들고, 그 기록을 이 사이트에 남깁니다.",
  dept_promo_desc: "카드뉴스 · SNS 운영으로 하이하이의 이야기를 전해요.",
  dept_culture_desc: "버킷 활동 · 행사 기획으로 함께하는 순간을 만들어요.",
  dept_volunteer_desc: "정기 · 외부 봉사로 우리 동네에 다정한 변화를 남겨요.",
  recruit_on: false,
  recruit_term: "13",
  recruit_period: "",
  recruit_title: RECRUIT_TITLE_DEFAULT,
  recruit_text: RECRUIT_BODY_DEFAULT,
  recruit_form_url: "",
  recruit_file_url: "",
  recruit_next_notice: "다음 지원서 접수: 2027년 3월 첫째 주 예정",
  recruit_schedule: "서류 접수|3/2(월)~3/13(금)\n서류 발표|3/16(월)\n면접|3/18(수)~3/20(금)\n최종 발표|3/23(월)",
  kakao_channel_url: "",
  recruit_hero: "",
  recruit_hero_folder_id: "",
  recruit_folder_id: "",
  recruit_notify_email: "hihigh0909@naver.com",
  voice_on: true,
  notices_on: true,
};

export const seedActivities: AdminActivity[] = [
  {
    id: "A-20261108-5e01",
    dept: "봉사부",
    type: "봉사",
    title: "보육원 운동회",
    date: "2026-11-08",
    author: "서OO",
    coverFileName: null,
    coverFileId: null,
    instagramUrl: "https://www.instagram.com/p/DfEBHUCAbPd/",
    participants: 14,
    excerpt: toExcerpt("달리기, 줄다리기, 보물찾기. 아이들이 끝까지 안 가려고 해서 30분 더 놀았어요."),
    body: "달리기, 줄다리기, 보물찾기. 아이들이 끝까지 안 가려고 해서 30분 더 놀았어요.",
    folderId: "seed-folder-volunteer",
    createdAt: "2026-11-09 20:10",
    updatedAt: "",
    source: "manual",
    published: true,
    deleted: false,
    note: "",
    folderUrl: "",
  },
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
    excerpt: toExcerpt("10월 한 달 동안의 활동을 카드뉴스로 정리했어요.\n\n봉사부의 플로깅, 문화부의 가을 소풍 이야기를 담았습니다."),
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
    excerpt: toExcerpt("비 온 다음 날이라 길이 미끄러웠지만 12명이 모여 두 시간 동안 쓰레기 봉투 8개를 채웠어요.\n\n다음 달에는 하천 쪽으로 가 보기로 했습니다."),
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
    id: "A-20260927-b4c1",
    dept: "홍보부",
    type: "카드뉴스",
    title: "9월 카드뉴스",
    date: "2026-09-27",
    author: "윤OO",
    coverFileName: null,
    coverFileId: null,
    instagramUrl: null,
    participants: 3,
    excerpt: toExcerpt("하반기 첫 활동들을 모았어요. 이번엔 사진 위주로 가볍게."),
    body: "하반기 첫 활동들을 모았어요. 이번엔 사진 위주로 가볍게.",
    folderId: "seed-folder-promo",
    createdAt: "2026-09-28 19:40",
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
    excerpt: toExcerpt(""),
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
  {
    id: "A-20260905-d2e7",
    dept: "봉사부",
    type: "봉사",
    title: "강북 백맥축제 행사 봉사",
    date: "2026-09-05",
    author: "최OO",
    coverFileName: null,
    coverFileId: null,
    instagramUrl: "https://www.instagram.com/p/DfEBHUCAbPd/",
    participants: 15,
    excerpt: toExcerpt("부스 운영과 동선 안내를 맡았어요. 더운 날이었지만 축제 주최 측에서 고맙다는 말을 많이 들었습니다."),
    body: "부스 운영과 동선 안내를 맡았어요. 더운 날이었지만 축제 주최 측에서 고맙다는 말을 많이 들었습니다.",
    folderId: "seed-folder-volunteer",
    createdAt: "2026-09-06 22:05",
    updatedAt: "",
    source: "manual",
    published: true,
    deleted: false,
    note: "",
    folderUrl: "",
  },
  {
    id: "A-20260822-a9f0",
    dept: "문화부",
    type: "기획",
    title: "하반기 총회 준비",
    date: "2026-08-22",
    author: "한OO",
    coverFileName: null,
    coverFileId: null,
    instagramUrl: null,
    participants: 8,
    excerpt: toExcerpt("총회 프로그램과 상품을 기획했어요. 올해는 부서별 영상 상영이 있어요."),
    body: "총회 프로그램과 상품을 기획했어요. 올해는 부서별 영상 상영이 있어요.",
    folderId: "seed-folder-culture",
    createdAt: "2026-08-23 11:30",
    updatedAt: "",
    source: "manual",
    published: true,
    deleted: false,
    note: "",
    folderUrl: "",
  },
  {
    id: "A-20260730-33ab",
    dept: "공통",
    type: "봉사",
    title: "4차산업 페스티벌 봉사",
    date: "2026-07-30",
    author: "정OO",
    coverFileName: null,
    coverFileId: null,
    instagramUrl: null,
    participants: 10,
    excerpt: toExcerpt("체험 부스에서 아이들 줄 세우기와 재료 나눠주기. 하루 종일 서 있었지만 재밌었어요."),
    body: "체험 부스에서 아이들 줄 세우기와 재료 나눠주기. 하루 종일 서 있었지만 재밌었어요.",
    folderId: "seed-folder-common",
    createdAt: "2026-07-31 18:00",
    updatedAt: "",
    source: "manual",
    published: true,
    deleted: false,
    note: "",
    folderUrl: "",
  },
];

export const seedStaff: Staff[] = [
  { id: "S-012-01", term: 12, name: "김OO", role: "회장", dept: "공통", photoFileId: null, intro: "즐겁게 봉사해요", order: 1 },
  { id: "S-012-02", term: 12, name: "이OO", role: "부회장", dept: "공통", photoFileId: null, intro: "", order: 2 },
  { id: "S-012-03", term: 12, name: "박OO", role: "총무", dept: "공통", photoFileId: null, intro: "", order: 3 },
  { id: "S-012-04", term: 12, name: "최OO", role: "봉사부장", dept: "봉사부", photoFileId: null, intro: "", order: 4 },
  { id: "S-012-05", term: 12, name: "한OO", role: "봉사차장", dept: "봉사부", photoFileId: null, intro: "", order: 5 },
  { id: "S-012-06", term: 12, name: "윤OO", role: "문화부장", dept: "문화부", photoFileId: null, intro: "", order: 6 },
  { id: "S-012-07", term: 12, name: "장OO", role: "문화차장", dept: "문화부", photoFileId: null, intro: "", order: 7 },
  { id: "S-012-08", term: 12, name: "임OO", role: "홍보부장", dept: "홍보부", photoFileId: null, intro: "", order: 8 },
  { id: "S-012-09", term: 12, name: "오OO", role: "홍보차장", dept: "홍보부", photoFileId: null, intro: "", order: 9 },
  { id: "S-011-01", term: 11, name: "정OO", role: "회장", dept: "공통", photoFileId: null, intro: "", order: 1 },
];

export const seedHistory: HistoryItem[] = [
  { id: "H-001", year: 2021, month: 3, title: "HI-HIGH 창립", description: "", order: 1 },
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
    author: "12기 총무",
  },
];

/** 예시 데이터 모드의 자료함: 데이터정의서 2.6 초기 행(리크루팅 5 · OT 2 · 회식 1 · 운영 2 · 에이전트 2 · 회계 1 · 자료 3). */
export const seedTemplates: TemplateItem[] = [
  { id: "T-001", category: "리크루팅", title: "하이하이 12기 서류 점수표", description: "", kind: "sheet", url: "https://docs.google.com/spreadsheets/", copyUrl: "https://docs.google.com/spreadsheets/", ownerDept: "", order: 1, archived: false },
  { id: "T-002", category: "리크루팅", title: "하이하이 12기 면접시간표(면접관 · 면접관리자 대상)", description: "", kind: "sheet", url: "https://docs.google.com/spreadsheets/", copyUrl: null, ownerDept: "", order: 2, archived: false },
  { id: "T-003", category: "리크루팅", title: "하이하이 12기 면접시간표(지원자 대상)", description: "공개 배포용", kind: "sheet", url: "https://docs.google.com/spreadsheets/", copyUrl: null, ownerDept: "", order: 3, archived: false },
  { id: "T-004", category: "리크루팅", title: "면접 평가표", description: "", kind: "doc", url: "https://docs.google.com/document/", copyUrl: null, ownerDept: "", order: 4, archived: false },
  { id: "T-005", category: "리크루팅", title: "지원서 양식 원본", description: "모집 화면의 양식 링크와 같은 파일", kind: "link", url: "https://drive.google.com/", copyUrl: null, ownerDept: "", order: 5, archived: false },
  { id: "T-006", category: "OT", title: "OT 조 배정 선호도 조사", description: "", kind: "form", url: "https://forms.gle/", copyUrl: "https://docs.google.com/forms/", ownerDept: "", order: 6, archived: false },
  { id: "T-007", category: "OT", title: "OT 조 배정(+미션)", description: "", kind: "sheet", url: "https://docs.google.com/spreadsheets/", copyUrl: null, ownerDept: "", order: 7, archived: false },
  { id: "T-008", category: "부서부원 회식", title: "회식 신청 · 정산 양식", description: "운영진이 채움", kind: "sheet", url: "https://docs.google.com/spreadsheets/", copyUrl: null, ownerDept: "", order: 8, archived: false },
  { id: "T-009", category: "운영", title: "행사 관리 시트", description: "", kind: "sheet", url: "https://docs.google.com/spreadsheets/", copyUrl: "https://docs.google.com/spreadsheets/", ownerDept: "", order: 9, archived: false },
  { id: "T-010", category: "운영", title: "예산 신청서", description: "", kind: "doc", url: "https://docs.google.com/document/", copyUrl: null, ownerDept: "", order: 10, archived: false },
  { id: "T-011", category: "에이전트", title: "월말 MVP 양식", description: "Claude에게 붙여넣는 프롬프트", kind: "doc", url: "https://docs.google.com/document/", copyUrl: null, ownerDept: "회장", order: 11, archived: false },
  { id: "T-012", category: "에이전트", title: "대나무숲 정리 양식", description: "한마디 정리 프롬프트", kind: "doc", url: "https://docs.google.com/document/", copyUrl: null, ownerDept: "회장", order: 12, archived: false },
  { id: "T-013", category: "회계", title: "모임통장 정산 프로그램", description: "월말 정산 → 공지문 생성", kind: "link", url: "https://example.com/", copyUrl: null, ownerDept: "총무", order: 13, archived: false },
  { id: "T-014", category: "자료", title: "회의록", description: "매주 운영진 회의", kind: "doc", url: "https://docs.google.com/document/", copyUrl: null, ownerDept: "회장", order: 14, archived: false },
  { id: "T-015", category: "자료", title: "인수인계 문서", description: "기수별 할 일 · 계정 · 연락처 정리", kind: "doc", url: "https://docs.google.com/document/", copyUrl: null, ownerDept: "", order: 15, archived: false },
  { id: "T-016", category: "자료", title: "스프레드시트 열기", description: "소개문 · 부서 · 운영진 · 연혁 편집", kind: "sheet", url: "https://docs.google.com/spreadsheets/", copyUrl: null, ownerDept: "", order: 16, archived: false },
];

/** 예시 데이터 모드의 FAQ(지원자 관점 9문항, 답은 자리만 — 지원서 확인 후 시트 Faq 탭에서 채운다). */
export const seedFaq: FaqItem[] = [
  { id: "F-001", category: "지원", question: "졸업생 및 입학 예정자도 지원가능한가요?", answer: ".", order: 1 },
  { id: "F-002", category: "지원", question: "지원서 얼굴 사진 필수인가요?", answer: ".", order: 2 },
  { id: "F-003", category: "지원", question: "경쟁률은 어느 정도인가요?", answer: ".", order: 3 },
  { id: "F-004", category: "지원", question: "면접 날짜 선택 가능한가요?", answer: ".", order: 4 },
  { id: "F-005", category: "지원", question: "서울 수도권 외 지역 대학생도 지원 가능한가요?", answer: ".", order: 5 },
  { id: "F-006", category: "지원", question: "다른 동아리와 병행 가능한가요?", answer: ".", order: 6 },
  { id: "F-007", category: "지원", question: "모집 시기와 지원 방법 어떻게 되나요?", answer: ".", order: 7 },
  { id: "F-008", category: "지원", question: "합격 발표는 언제, 어떻게 안내되나요?", answer: ".", order: 8 },
  { id: "F-009", category: "지원", question: "부서는 지원할 때 선택하나요? 복수 지원 가능한가요?", answer: "부서는 OT 이후 별도 지원서 폼으로 모집해요. 지원서 안의 부서 희망 여부는 동아리 선발 결과에 영향을 주지 않아요.", order: 9 },
  { id: "F-010", category: "지원", question: "봉사 경험이 없어도 지원 가능한가요?", answer: ".", order: 10 },
  { id: "F-011", category: "활동", question: "(봉사 OR 버킷)에만 관심이 있어요 둘 중 하나만 활동이 가능한가요?", answer: ".", order: 11 },
  { id: "F-012", category: "활동", question: "정기 모임은 언제이며, 활동 장소는 어디인가요?", answer: ".", order: 12 },
  { id: "F-013", category: "활동", question: "활동은 얼마나 자주 하나요?", answer: "매주 봉사와 버킷이 열려요. 11기에서는 총 12번의 봉사와 20번의 버킷을 진행했어요.", order: 13 },
  { id: "F-014", category: "활동", question: "시험 기간에 활동 하나요?", answer: "봉사와 버킷은 시험 기간 2주를 제외하고 매주 꾸준히 열려요.", order: 14 },
  { id: "F-015", category: "활동", question: "봉사시간 인정받을 수 있나요?", answer: "1365 또는 VMS 인증이 가능한 봉사는 모집 공지에 인증 가능 여부와 시간을 따로 안내해요. 버킷과 친목 활동은 봉사 시간으로 인정되지 않아요.", order: 15 },
  { id: "F-016", category: "활동", question: "어떤 활동을 주로 하나요?", answer: "주말마다 1365 혹은 VMS에서 봉사 시간 인증이 가능한 다양한 봉사를 찾아 진행해요. 휴학생과 주말에 시간이 없는 분들을 위한 평일 봉사도 있어요.\n\n다른 봉사 동아리와 달리 주말 · 평일에 부원들이 원하는 버킷리스트를 친목 활동으로 진행해요. 봉사부원과 문화부원이 기획하고 이끌어서, 봉사와 버킷은 시험 기간 2주를 빼고 매주 꾸준히 열려요.", order: 16 },
  { id: "F-017", category: "활동", question: "활동 신청 방식은 어떤 방식으로 진행되나요?", answer: "봉사와 버킷 활동이 공지되면 정해진 기간 안에 신청할 수 있어요. 신청 인원이 많으면 선착순으로 참여 인원이 확정돼요.", order: 17 },
  { id: "F-018", category: "활동", question: "한 달에 최소 몇 번 이상 참여해야 한다는 강제성이 있나요?", answer: "필수 참여 횟수는 없어요. 다만 한 학기 안에 봉사 · 버킷 · 전체 활동(MT, 종강총회 등) 중 2회 이상 참여해야 다음 기수 연임이 가능해요.", order: 18 },
  { id: "F-019", category: "활동", question: "활동 신청 뒤 취소해도 불이익 없나요?", answer: "부득이한 사정으로 취소할 때는 활동 담당자에게 미리 알려 주세요. 반복적인 당일 취소나 무단 불참은 다른 부원의 참여 기회를 제한할 수 있어서, 이후 활동 신청에 불이익이 있을 수 있어요.", order: 19 },
  { id: "F-020", category: "활동", question: "이전 기수의 활동은 다시 진행되지 않나요?", answer: "전 기수에서 진행한 봉사와 버킷도 그대로 진행할 수 있고, 새로운 봉사와 버킷도 진행돼요. 봉사 · 버킷 선정은 해당 부서의 재량에 맡기되, 일반 부원도 희망하는 활동이 있다면 운영진 · 부서부원과 함께 열 수 있어요.", order: 20 },
  { id: "F-021", category: "활동", question: "활동비는 어떻게 부담하나요?", answer: "각 활동은 주최자가 활동 후 정산해요. 여행처럼 비용이 큰 활동은 예상 비용을 미리 알린 뒤 신청을 받아요.", order: 21 },
  { id: "F-022", category: "부서", question: "부서를 지원하지 않을 경우 불이익이 있나요?", answer: "지원서 안의 부서 희망 여부는 동아리 선발 결과에 영향을 주지 않아요. 부서에 지원하지 않아도 불이익은 없어요.", order: 22 },
  { id: "F-023", category: "부서", question: "부서 선발 과정과 구성은 어떻게 되나요?", answer: "OT 이후 별도 지원서 폼으로 모집하고, 봉사부 · 문화부 각 10명, 홍보부 12명을 선발해요.", order: 23 },
  { id: "F-024", category: "부서", question: "부서별 역할이 궁금해요", answer: "▫️ 봉사부: 부원들과 조를 짜서 봉사를 기획해요. 1365 · VMS에서 봉사를 고르거나 직접 기획 · 주최하고, 대표적으로 어린이집 산타 봉사, 제과 · 제빵 봉사 등을 주최했어요. 농활처럼 인기 있는 봉사에는 선착순 없이 미리 이름을 올릴 수 있어요.\n\n▫️ 문화부: 부원들과 조를 짜서 버킷을 기획해요. 가벼운 모임부터 여행까지 — 볼링, 을지로 모임, 월미도 당일치기 여행 등을 주최했고, 일일호프 · 할로윈 파티처럼 인기 있는 버킷에는 선착순 없이 미리 이름을 올릴 수 있어요.\n\n▫️ 홍보부: 홍보팀과 기자단으로 나뉘어 카페 · 인스타그램 관리, 카드뉴스 제작, 활동 촬영을 맡아요. 홍보팀은 홍보물 제작에, 기자단은 촬영에 주력해요. 활동을 기록하려고 봉사 · 버킷에 우선 참여하기 때문에 선착순 없이 미리 이름을 올릴 수 있어요.", order: 24 },
  { id: "F-025", category: "부서", question: "부서부원의 이점이 뭔가요?", answer: "원하는 봉사 · 버킷을 직접 열 수 있고, 인기 활동에 우선 참여할 수 있어요. 각 부서는 회식과 여행을 진행하며 신입 부원이 적응하도록 도와요. 단순히 봉사 시간을 채우고 버킷을 즐기는 것을 넘어, 더 깊은 소속감과 추억을 남길 수 있어요.", order: 25 },
  { id: "F-026", category: "기타", question: "공지된 면접 날짜에 어려운 경우 다른 날짜에 면접을 볼 수 있나요?", answer: "운영진이 함께 진행하는 공식 면접은 지정된 이틀 동안 진행해요. 부득이하게 참석하기 어렵다면 추가 비대면(Zoom) 면접이 가능해요. 지원서를 낼 때 ① Zoom 면접 요청 여부 ② 희망 시간대를 적어 주세요.", order: 26 },
  { id: "F-027", category: "기타", question: "면접 장소와 시간은 어떻게 되나요? 성비 등 활동 전반이 궁금합니다.", answer: "면접 장소와 시간은 1차 합격 안내 문자로 알려 드려요. 11기 기준 활동 부원의 성비는 약 1:1이고, 20대 초반부터 후반까지 다양한 연령대의 대학생이 함께 활동하고 있어요.", order: 27 },
  { id: "F-028", category: "기타", question: "OT 필참인가요?", answer: "필수는 아니지만, 모든 부원이 모이는 자리라 동아리에 적응하는 데 중요해요. 부서부원을 희망한다면 더욱 참여를 권해요.", order: 28 },
  { id: "F-029", category: "기타", question: "혼자 지원해도 활동 잘 적응할 수 있나요?", answer: "하이하이에는 혼자 지원하는 부원이 많고, 봉사 · 버킷 활동을 하면서 자연스럽게 다른 부원들과 어울릴 수 있어요. OT조 · 친목조, 시험기간 대전 같은 이벤트로 많은 인원 속에서도 계속 만날 기회가 있고, 임원진과 부서원이 처음 참여하는 부원도 부담 없이 적응하도록 도와요.", order: 29 },
  { id: "F-030", category: "기타", question: "최종 결과는 어떻게 확인하나요?", answer: "최종 합격자는 단체 카톡방 초대로 발표해요. 발표 일정은 /recruit 의 접수 일정에서 볼 수 있어요.\n\n아쉽게 합격하지 못한 분께는 죄송하지만 따로 연락을 드리지 않아요. 양해 부탁드려요.", order: 30 },
  { id: "F-031", category: "기타", question: "지원자 대상 이벤트가 있다고 들었는데 어떻게 참여하나요?", answer: "지원자 대상 인스타그램 스토리 공유 이벤트를 하고 있고, 참여한 분께는 서류 평가에서 가점이 있어요. 구체적인 참여 방법과 혜택은 공식 계정(@hihigh__official) 하이라이트에서 확인할 수 있어요.", order: 31 },
];

/** 시트에 Faq 탭이 아직 없을 때 보여 주는 기존 6문항(탭을 만들기 전에 배포돼도 /faq가 비지 않게). */
export const legacyFaq: FaqItem[] = [
  { id: "L-001", question: "하이하이는 어떤 동아리인가요?", answer: "함께 봉사하고, 각자의 재능으로 좋은 변화를 만들어 가는 동아리예요. 자세한 소개는 /about 과 /executives 에서 볼 수 있어요.", category: "기타", order: 1 },
  { id: "L-002", question: "예정된 활동은 어디에서 확인하나요?", answer: "/schedule 에서 이달의 활동을, /activities 에서 지난 활동의 사진과 후기를 볼 수 있어요.", category: "기타", order: 2 },
  { id: "L-003", question: "활동은 어떻게 신청하나요?", answer: "사이트의 ‘활동 신청’ 버튼을 누르면 신청 사이트로 이동해요. 모집 조건과 정원은 그곳에서 확인할 수 있어요. /apply 로 들어가도 같아요.", category: "기타", order: 3 },
  { id: "L-004", question: "처음 참여할 때 준비할 것이 있나요?", answer: "활동마다 준비물과 장소가 달라요. 참여하려는 활동의 안내를 먼저 확인해 주세요. 세부 내용은 운영진이 확정하는 대로 신청 사이트에 올라와요.", category: "기타", order: 4 },
  { id: "L-005", question: "회비는 어떻게 쓰이나요?", answer: "월별 수입 · 지출 · 잔액은 /finance 에서 볼 수 있어요. 아직 공개 전이면 문의 이메일로 물어봐 주세요.", category: "기타", order: 5 },
  { id: "L-006", question: "사진이나 글을 내려 달라고 할 수 있나요?", answer: "네. /privacy 에 적힌 대로 요청하면 24시간 안에 비공개로 바꿔요.", category: "기타", order: 6 },
];

/** 예시 데이터 모드의 지원자(운영진 화면 미리보기용). 실제 제출은 시트 연결 후에만 된다. */
export const seedApplicants: Applicant[] = [
  { id: "P-20270302-7f3a", submittedAt: "2027-03-02 21:14", term: "19", name: "홍길동", contact: "010-1234-5678", fileId: "", fileUrl: "", driveUrl: "", status: "received", note: "", purged: false },
  { id: "P-20270303-1b2c", submittedAt: "2027-03-03 09:40", term: "19", name: "김하이", contact: "010-2345-6789", fileId: "", fileUrl: "", driveUrl: "", status: "issue", note: "면접 3/18 14:00", purged: false },
  { id: "P-20260305-9e0d", submittedAt: "2026-03-05 18:02", term: "18", name: "", contact: "", fileId: "", fileUrl: "", driveUrl: "", status: "ok", note: "", purged: true },
];

export const seedSchedule: ScheduleItem[] = [
  { id: "ACT-20261108-A1", title: "보육원 운동회", date: "2026-11-08", startTime: "10:00", place: "강북 보육원", kind: "봉사", recruiting: true },
  { id: "ACT-20261115-B2", title: "하반기 총회", date: "2026-11-15", startTime: "18:00", place: "학생회관", kind: "버킷", recruiting: true },
  { id: "ACT-20261122-C3", title: "플로깅", date: "2026-11-22", startTime: "14:00", place: "등촌마을", kind: "봉사", recruiting: false },
];

/** 홈 후기 띠 예시(임시 글). 실제 후기는 운영진 화면 · Reviews 탭에서 관리한다. */
export const seedReviews: Review[] = [
  { id: "R-20261101-a001", createdAt: "2026-11-01 10:00", dept: "봉사부", name: "민**", term: 12, body: "어린이집 산타 봉사에서 아이들이 선물 받고 웃던 얼굴이 아직도 생각나요. 조원들과 몇 주 동안 준비한 게 한순간에 보상받은 느낌이었어요.", hidden: false },
  { id: "R-20261101-a002", createdAt: "2026-11-01 10:01", dept: "봉사부", name: "서**", term: 11, body: "처음엔 봉사 시간 채우려고 들어왔는데, 제과 · 제빵 봉사를 하면서 오히려 제가 위로받는 시간이 됐어요.", hidden: false },
  { id: "R-20261101-a003", createdAt: "2026-11-01 10:02", dept: "봉사부", name: "준**", term: 12, body: "농활은 선착순 걱정 없이 미리 신청할 수 있어서 좋았어요. 땀 흘리고 다 같이 먹은 저녁이 제일 맛있었어요.", hidden: false },
  { id: "R-20261101-b001", createdAt: "2026-11-01 10:03", dept: "문화부", name: "지**", term: 12, body: "볼링 모임에서 처음 본 사람들이랑 금방 친해졌어요. 봉사 말고도 같이 노는 시간이 있어서 동아리가 더 좋아졌어요.", hidden: false },
  { id: "R-20261101-b002", createdAt: "2026-11-01 10:04", dept: "문화부", name: "하**", term: 10, body: "월미도 당일치기는 조원들이 직접 코스를 짜서 더 특별했어요. 버킷리스트를 하나씩 지워 가는 재미가 있어요.", hidden: false },
  { id: "R-20261101-b003", createdAt: "2026-11-01 10:05", dept: "문화부", name: "유**", term: 11, body: "일일호프 준비하면서 밤새 회의했던 게 제일 기억에 남아요. 힘들었지만 끝나고 나니 다 추억이에요.", hidden: false },
  { id: "R-20261101-c001", createdAt: "2026-11-01 10:06", dept: "홍보부", name: "도**", term: 12, body: "카드뉴스를 처음 만들어 봤는데, 우리가 한 활동을 기록으로 남기는 일이 생각보다 뿌듯했어요.", hidden: false },
  { id: "R-20261101-c002", createdAt: "2026-11-01 10:07", dept: "홍보부", name: "채**", term: 11, body: "촬영 담당으로 봉사와 버킷에 우선 참여할 수 있어서 좋았어요. 사진 속에 우리 동아리의 분위기를 담는 게 재밌어요.", hidden: false },
  { id: "R-20261101-c003", createdAt: "2026-11-01 10:08", dept: "홍보부", name: "윤**", term: 10, body: "인스타그램을 관리하면서 동아리 사람들을 한 명 한 명 더 알게 됐어요. 기자단 활동도 추천해요.", hidden: false },
];

export const seedVoices: Voice[] = [
  { id: "V-20261003-9c2e", createdAt: "2026-10-03 21:14", kind: "칭찬", scope: "public", body: "지난주 플로깅 때 비 맞으면서도 끝까지 함께해 준 봉사부 모두 고마워요. 덕분에 끝까지 할 수 있었어요.", hidden: false, note: "", month: "2026-10" },
  { id: "V-20261001-4f1a", createdAt: "2026-10-01 09:02", kind: "건의", scope: "public", body: "총회 공지는 일주일 전에 올려 주면 일정 조정이 훨씬 편할 것 같아요.", hidden: false, note: "", month: "2026-10" },
  { id: "V-20260928-b7d3", createdAt: "2026-09-28 18:40", kind: "불편한 일", scope: "staff", body: "회식 자리에서 늦게 온 사람한테 벌주 분위기가 있었는데, 다음엔 안 했으면 좋겠어요.", hidden: false, note: "10/15 회의에서 논의", month: "2026-09" },
  { id: "V-20260920-1e2f", createdAt: "2026-09-20 12:11", kind: "봉사/버킷 후기", scope: "public", body: "보육원 운동회 준비하면서 아이들이 먼저 이름 불러 줘서 뭉클했어요. 다음에도 꼭 가고 싶어요.", hidden: false, note: "", month: "2026-09" },
];


/** 공지사항 예시(임시 글). 실제 글은 운영진 화면 · Notices 탭에서 쓴다. */
export const seedNotices: Notice[] = [
  { id: "NT-20261101-a001", date: "2026-11-01", title: "공지사항 게시판을 열었어요", body: "하이하이 소식을 이곳에 모아 둘게요.\n\n활동 일정은 /schedule 에서, 활동 신청은 /apply 에서 할 수 있어요.", pinned: true, hidden: false, seq: 2 },
  { id: "NT-20261103-a002", date: "2026-11-03", title: "11월 정기 모임 안내", body: "11월 정기 모임 장소와 시간은 단체 카톡방 공지를 확인해 주세요.\n\n처음 오는 부원도 편하게 오세요. 궁금한 점은 /faq 에 정리해 두었어요.", pinned: false, hidden: false, seq: 3 },
  { id: "NT-20261020-a003", date: "2026-10-20", title: "중간고사 기간 활동 쉬어 가요", body: "시험 기간 2주 동안은 봉사와 버킷이 열리지 않아요. 시험이 끝나면 다시 만나요.", pinned: false, hidden: false, seq: 4 },
];

/**
 * 인사이트 예시(SCR-A15, 시트가 없을 때만). 오늘 기준 지난 12개월 게시물 · 최근 45일 하루 기록을 규칙으로 만든다(무작위 아님 — 화면이 매번 같게).
 * 실제 숫자는 Apps Script(Insights.gs)가 Insights · InsightsPosts 탭에 쌓는다.
 */
export function seedInsights(today: string): { days: InsightDay[]; posts: InsightPost[]; applicantCounts: Record<string, number> } {
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const day = (offset: number) => new Date(Date.UTC(y, m - 1, d - offset, 12)).toISOString().slice(0, 10);
  const posts: InsightPost[] = [];
  for (let i = 0; i < 48; i += 1) {
    const wave = 1 + ((i * 7) % 5) / 10;
    posts.push({ id: `seed-${i}`, postedAt: day(4 + i * 7), permalink: "", likes: Math.round((90 - i) * wave), comments: (i * 3) % 9, views: Math.round((1600 - i * 18) * wave), reach: Math.round((1100 - i * 12) * wave), saves: i % 6, shares: i % 4 });
  }
  const days: InsightDay[] = [];
  for (let i = 45; i >= 1; i -= 1) days.push({ date: day(i), followers: 1180 + (45 - i) * 2, views: 380 + ((i * 37) % 160), reach: 240 + ((i * 23) % 90), interactions: 20 + (i % 15) });
  return { days, posts, applicantCounts: { "10": 148, "11": 152, "12": 137 } };
}

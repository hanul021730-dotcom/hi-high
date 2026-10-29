import type { SiteData } from "./types";

export const seed: SiteData = {
  siteName: "하이하이",
  tagline: "서로의 하루에 좋은 일을 더해요.",
  introduction:
    "하이하이는 작은 실천을 함께 이어 가는 봉사 동아리입니다. 기획하고, 만들고, 참여하며 우리가 사는 곳에 다정한 변화를 남깁니다.",
  contactEmail: "hihigh0909@naver.com",
  heroNotice: "새로운 활동은 곧 공개됩니다. 함께할 다음 순간을 기대해 주세요!",
  departments: [
    { id: "planning", name: "기획팀", description: "아이디어를 활동으로 바꾸고 현장을 준비해요.", color: "peach" },
    { id: "design", name: "디자인팀", description: "하이하이의 이야기를 보기 좋게 전해요.", color: "lavender" },
    { id: "operation", name: "운영팀", description: "일정과 참여 과정을 매끄럽게 연결해요.", color: "mint" },
  ],
  activities: [],
  ledger: [],
  members: [],
  forms: [],
  docs: [],
  externalLinks: [],
};

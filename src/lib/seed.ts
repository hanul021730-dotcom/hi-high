import type { SiteData } from "./types";

export const seed: SiteData = {
  siteName: "하이하이",
  tagline: "서로의 하루에 좋은 일을 더해요.",
  introduction:
    "하이하이는 작은 실천을 함께 이어 가는 봉사 동아리입니다. 기획하고, 만들고, 참여하며 우리가 사는 곳에 다정한 변화를 남깁니다.",
  contactEmail: "hihigh0909@naver.com",
  heroNotice: "새로운 활동은 곧 공개됩니다. 함께할 다음 순간을 기대해 주세요!",
  departments: [
    { id: "planning", name: "봉사부", description: "봉사 활동을 기획하고 함께할 사람들을 이끌어요.", color: "peach" },
    { id: "design", name: "문화부", description: "버킷 활동을 기획하고 즐거운 분위기를 만들어요.", color: "lavender" },
    { id: "operation", name: "홍보부", description: "활동 카드뉴스를 만들고 기자단으로 현장의 이야기를 전해요.", color: "mint" },
  ],
  activities: [],
  ledger: [],
  members: [],
  forms: [],
  docs: [],
  externalLinks: [],
};

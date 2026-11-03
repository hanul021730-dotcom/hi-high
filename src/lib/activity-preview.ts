import "server-only";
// 시트가 연결되지 않은 디자인 검토 환경 전용. 이미 공개된 사진 사본이며 실제 시트에 저장하지 않는다.
import type { ExplorerItem } from "@/components/activity/activity-explorer";
export const activityPreview: ExplorerItem[] = [
  {
    id: "preview-rural",
    title: "촌에 가면 생기는 일",
    dept: "홍보부",
    type: "농촌활동",
    date: "2026-10-28",
    author: "HI-HIGH",
    participants: null,
    body: "익숙한 도시를 잠시 벗어나, 마을의 하루에 함께했어요.\n\n서로 손을 보태며 완성한 작은 일들. 함께 흘린 땀과 웃음을 오래 기억할 거예요.",
    instagramUrl: null,
    photos: [
      {
        src: "/activity-preview/rural.jpg",
        alt: "12기 농촌활동 공개 카드뉴스 대표 사진",
      },
    ],
  },
  {
    id: "preview-culture",
    title: "혜화에서 보낸 우리의 하루",
    dept: "문화부",
    type: "버킷 활동",
    date: "2026-10-26",
    author: "HI-HIGH",
    participants: null,
    body: "연극 한 편, 맛있는 한 끼, 그리고 끊이지 않던 이야기.\n\n각자의 일상에서 잠깐 벗어나 새로운 추억을 만들었어요. 하이하이의 버킷리스트는 이렇게 한 칸씩 채워져요.",
    instagramUrl: null,
    photos: [
      {
        src: "/activity-preview/culture.jpg",
        alt: "혜화 연극 맛집 버킷 공개 카드뉴스 대표 사진",
      },
    ],
  },
  {
    id: "preview-forest",
    title: "서울숲에서 찾은 작은 즐거움",
    dept: "봉사부",
    type: "퀴즈 봉사",
    date: "2026-09-11",
    author: "HI-HIGH",
    participants: null,
    body: "초록이 가득한 서울숲에서 사람들을 만났어요.\n\n함께 퀴즈를 풀고 정원을 거닐며 나눈 다정한 시간. 작은 참여가 누군가의 하루에 즐거움이 되길 바라요.",
    instagramUrl: null,
    photos: [
      {
        src: "/activity-preview/forest.jpg",
        alt: "서울숲 퀴즈 봉사 공개 카드뉴스 대표 사진",
      },
    ],
  },
];

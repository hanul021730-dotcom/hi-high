// 공용 문구 (화면설계서 7장). 해요체 · 짧게.
export const COPY = {
  emptyActivities: "아직 공개된 활동이 없어요",
  emptyActivitiesHint: "부서장이 활동을 제출하고 운영진이 공개하면 여기에 나와요.",
  scheduleFailed: "일정을 불러오지 못했어요",
  scheduleFailedHint: "신청 사이트에서 바로 확인할 수 있어요.",
  emptySchedule: "다가오는 일정이 없어요",
  loginFailed: "비밀번호가 맞지 않아요. 회장에게 확인해 주세요.",
  authNotConfigured: "운영진 비밀번호가 아직 설정되지 않았어요. 환경변수를 먼저 넣어 주세요.",
  seedBanner: "예시 데이터로 표시 중이에요. 시트를 연결하면 실제 내용이 나와요.",
  notFoundTitle: "페이지를 찾지 못했어요",
  notFoundHint: "주소가 바뀌었거나 비공개로 전환된 활동일 수 있어요.",
  errorTitle: "문제가 생겼어요",
  errorHint: "잠시 후 다시 시도해 주세요. 계속 그러면 운영진에게 알려 주세요.",
  voiceOff: "지금은 한마디를 받지 않아요.",
  emptyVoices: "아직 올라온 한마디가 없어요",
  emptyVoicesHint: "첫 한마디를 남겨 보세요.",
} as const;

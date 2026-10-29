import type { Metadata } from "next";
import { LeadershipDirectory } from "./leadership-directory";
import "./executives.css";

export const metadata: Metadata = {
  title: "역대 임원진",
  description: "하이하이를 이어 온 역대 임원진을 소개합니다.",
};

export default function ExecutivesPage() {
  return <LeadershipDirectory />;
}

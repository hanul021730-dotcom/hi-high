import type { Metadata } from "next";
import { getSiteData } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import ApplyForm from "./ApplyForm";

export const metadata: Metadata = { title: "활동 신청" };
export const dynamic = "force-dynamic";

export default async function Apply() {
  const data = await getSiteData();
  return <main><PageHeader eyebrow="JOIN US" title="함께할 준비가 됐나요?" description="참여하고 싶은 활동을 선택해 신청해 주세요. 운영진이 확인 후 안내합니다."/><section className="container section compact apply-layout"><div className="apply-intro"><span className="eyebrow">HOW IT WORKS</span><h2>좋은 일은<br/>함께할 때 더 커져요.</h2><ol><li><b>01</b><span>활동을 고르고 신청서를 작성해요.</span></li><li><b>02</b><span>운영진이 신청 내용을 확인해요.</span></li><li><b>03</b><span>안내를 받고 함께 참여해요!</span></li></ol></div><ApplyForm activities={data.activities.filter((a) => a.status === "open")}/></section></main>;
}

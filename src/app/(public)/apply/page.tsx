// /apply — 활동 신청은 HI-HIGH 신청 사이트에서. Config.apply_url로 307 리다이렉트 (FN-C01, ADR-04).
import { redirect } from "next/navigation";
import { getSiteConfig } from "@/lib/repo/config";

export default async function Apply() {
  const config = await getSiteConfig();
  redirect(config.apply_url);
}

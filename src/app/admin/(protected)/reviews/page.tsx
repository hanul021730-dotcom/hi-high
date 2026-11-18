// SCR-A09 후기 관리는 2026-11-18(BL-74)에 사이트 설정(SCR-A03)의 '후기' 칸으로 옮겼다. 예전 주소는 그리로 보낸다.
import { redirect } from "next/navigation";

export default function AdminReviews(): never {
  redirect("/admin/settings?from=reviews#set-reviews");
}

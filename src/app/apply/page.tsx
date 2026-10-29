import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { APPLICATION_URL } from "@/lib/links";

export const metadata: Metadata = { title: "활동 신청" };

export default function Apply() {
  redirect(APPLICATION_URL);
}

import type { Metadata } from "next";
import { databaseConfigured, getSiteData } from "@/lib/db";
import { isAdmin, passwordConfigured } from "@/lib/auth";
import AdminClient from "./AdminClient";

export const metadata: Metadata = { title: "운영진", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Admin() {
  const authenticated = await isAdmin();
  const data = authenticated ? await getSiteData() : null;
  return <AdminClient initialData={data} authenticated={authenticated} databaseReady={databaseConfigured()} passwordReady={passwordConfigured()}/>;
}

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "hihigh_admin";
const MAX_AGE = 60 * 60 * 24 * 14;

function signature(expires: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) return "";
  return createHmac("sha256", secret).update(`hihigh-admin:${expires}`).digest("hex");
}

export function passwordConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32);
}

export function checkPassword(value: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !passwordConfigured()) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function makeSession() {
  const expires = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  return { value: `${expires}.${signature(expires)}`, maxAge: MAX_AGE };
}

export async function isAdmin() {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value || !passwordConfigured()) return false;
  const [expires, digest] = value.split(".");
  if (!expires || !digest || !/^\d+$/.test(expires) || Number(expires) < Date.now() / 1000) return false;
  const expected = signature(expires);
  const a = Buffer.from(digest);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const sessionCookie = COOKIE;

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { get, now, run } from "./db.ts";
import { SITE_URL } from "./site.ts";

export type User = { id: string; nickname: string; email: string; is_example: number };
const COOKIE = "session";
const DAYS = 30;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
}
export function checkPassword(pw: string, stored: string | null) {
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(Buffer.from(hash, "hex"), scryptSync(pw, salt, 64));
}

export async function getUser(): Promise<User | undefined> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return undefined;
  return get<User>(
    `SELECT u.id, u.nickname, u.email, u.is_example FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`, sha(token), now());
}
export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + DAYS * 864e5);
  run("INSERT INTO sessions VALUES (?, ?, ?)", sha(token), userId, expires.toISOString());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires, secure: SITE_URL.startsWith("https://") });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) run("DELETE FROM sessions WHERE token_hash = ?", sha(token));
  jar.delete(COOKIE);
}
/** 로그인 뒤 돌아갈 주소는 우리 사이트 안의 경로만 허용한다. */
export const safeNext = (s: unknown) => (typeof s === "string" && /^\/(?![\/\\])/.test(s) ? s : "/");

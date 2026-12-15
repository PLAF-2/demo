import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "@/components/forms";
import { safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "가입하기" };
export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  return <div className="page narrow"><h1>가입하기</h1><SignupForm next={next} /><p className="after">이미 가입했다면 <Link href={`/login?next=${encodeURIComponent(next)}`}>로그인</Link></p></div>;
}

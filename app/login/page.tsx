import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/forms";
import { demoLogin } from "@/lib/actions";
import { safeNext } from "@/lib/auth";
import { all } from "@/lib/db";
import { DEMO_LOGIN } from "@/lib/site";

export const metadata: Metadata = { title: "로그인" };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const examples = DEMO_LOGIN ? all<{ id: string; nickname: string }>("SELECT id, nickname FROM users WHERE is_example = 1 AND id <> 'system' ORDER BY created_at LIMIT 4") : [];
  return (
    <div className="page narrow">
      <h1>로그인</h1>
      <LoginForm next={next} />
      <p className="after">처음이라면 <Link href={`/signup?next=${encodeURIComponent(next)}`}>가입하기</Link></p>
      {examples.length > 0 && (
        <div className="examples">
          <h2>시연 계정으로 들어가기</h2>
          <form action={demoLogin}>
            <input type="hidden" name="next" value={next} />
            {examples.map((u) => <button key={u.id} name="id" value={u.id} className="btn ghost">{u.nickname}</button>)}
          </form>
        </div>
      )}
    </div>
  );
}

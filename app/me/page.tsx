import type { Metadata } from "next";
import Link from "next/link";
import { RenameForm } from "@/components/forms";
import { Ticket } from "@/components/ticket";
import { Empty, RecordPost, ShowRow } from "@/components/ui";
import { deleteTicket } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { dotDate } from "@/lib/format";
import { attendedWithoutRecord, recordsOfUser, yearTickets } from "@/lib/queries";
import { fromRec } from "@/lib/ticket";
import { THEMES, asTheme } from "@/lib/year-ticket";

export const metadata: Metadata = { title: "내 페이지" };
export default async function Me({ searchParams }: { searchParams: Promise<{ year?: string; theme?: string; made?: string }> }) {
  const me = await requireUser("/me");
  const q = await searchParams;
  const todo = attendedWithoutRecord(me.id);
  const posts = recordsOfUser(me.id);
  const years = yearTickets(me.id);
  const year = q.year && years.has(q.year) ? q.year : [...years.keys()][0];
  const theme = asTheme(q.theme);
  const list = years.get(year) ?? [];
  const to = (y: string, t: string) => `/me?year=${y}&theme=${t}`;
  // 기록을 고치면 주소가 바뀌어 새 그림을 받는다
  const v = (r: (typeof list)[number]) => encodeURIComponent(`${r.photos[0] ?? ""}${r.time ?? ""}${r.no}${r.pos ?? ""}`);
  return (
    <div className="page">
      <div className="head mehead">
        <div><p className="kicker">my live tickets</p><h1>{me.nickname}</h1></div>
        <Link href="/me/tickets/new" className="btn">티켓 만들기</Link>
      </div>
      {q.made && <p className="notice">{q.made === "edit" ? "티켓을 고쳤어요." : "티켓을 만들었어요. 이 티켓은 내 페이지에서만 보여요."}</p>}
      {year ? (
        <section className="yearbook">
          <nav className="years" aria-label="연도">
            {[...years].map(([y, l]) => <Link key={y} href={to(y, theme)} scroll={false} aria-current={y === year ? "page" : undefined}>{y}<small>{l.length}장</small></Link>)}
          </nav>
          <div className="yearbar">
            <div className="seg" role="group" aria-label="티켓 모양">
              {Object.entries(THEMES).map(([t, label]) => <Link key={t} href={to(year, t)} scroll={false} aria-current={t === theme ? "true" : undefined}>{label}</Link>)}
            </div>
            <a className="btn" href={`/me/year?year=${year}&theme=${theme}`} download={`${year}-공연-티켓.png`}>{year}년 한 장으로 저장</a>
          </div>
          <ul className="wall">
            {list.map((r) => (
              <li key={r.id}>
                <div role="img" aria-label={`${r.band}, ${dotDate(r.date)} ${r.venue} 티켓`}><Ticket t={fromRec(r, r.no)} theme={theme} /></div>
                <div className="wall-actions">
                  <a href={`/me/ticket?id=${r.id}&theme=${theme}&v=${v(r)}`} download={`${r.band}-${r.date}.png`} aria-label={`${r.band} ${dotDate(r.date)} 티켓 이미지 저장`}>이미지로 저장</a>
                  <Link href={`/me/tickets/${r.id}/edit`}>고치기</Link>
                  <details className="confirm"><summary className="link">지우기</summary><form action={deleteTicket}><input type="hidden" name="ticket" value={r.id} /><p>이 티켓을 지울까요? 되돌릴 수 없어요.</p><button className="btn danger small">티켓 지우기</button></form></details>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : <Empty title="아직 모은 티켓이 없어요"><p>다녀온 공연의 사진 한 장으로 티켓을 만들면 여기에 한 해씩 모여요. 티켓은 나만 볼 수 있어요.</p><Link className="btn" href="/me/tickets/new">첫 티켓 만들기</Link></Empty>}
      {posts.length > 0 && <section><h2>내가 올린 공연 기록</h2><div className="posts">{posts.map((p) => <RecordPost key={p.id} r={p} />)}</div></section>}
      {todo.length > 0 && <section><h2>갔는데 아직 기록을 안 올린 공연</h2><div>{todo.map((s) => <ShowRow key={s.id} s={s} lead="band" />)}</div></section>}
      <section><h2>프로필</h2><RenameForm nickname={me.nickname} /></section>
    </div>
  );
}

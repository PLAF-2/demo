import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShowForm } from "@/components/forms";
import { bandHref, inkVars } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { dotDate } from "@/lib/format";
import { bandBySlug, events, showsOfBand } from "@/lib/queries";

export const metadata: Metadata = { title: "공연 기록 올리기" };
export default async function NewShow({ params }: { params: Promise<{ slug: string }> }) {
  const b = bandBySlug(decodeURIComponent((await params).slug));
  if (!b) notFound();
  await requireUser(`${bandHref(b.slug)}/shows/new`);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
  const shows = showsOfBand(b.id).slice(0, 8);
  return (
    <div className="page narrow" style={inkVars(b.ink)}>
      <p className="kicker">{b.name}</p>
      <h1>어떤 공연이었나요?</h1>
      <p className="sub">공연을 고르면 다음 화면에서 사진과 동영상을 캡션과 함께 올려요.</p>
      {shows.length > 0 && (
        <section className="pickshow">
          <h2>이미 있는 공연</h2>
          <div className="chips">{shows.map((s) => <Link key={s.id} href={`/shows/${s.id}/record`} className="pill"><b>{dotDate(s.date)}</b>{s.title ?? s.venue}</Link>)}</div>
          <p className="after">목록에 없으면 아래에 새로 적어 주세요.</p>
        </section>
      )}
      <ShowForm band={b.id} today={today} events={events().map((e) => ({ id: e.id, name: e.name, start: e.start_date, end: e.end_date }))} />
    </div>
  );
}

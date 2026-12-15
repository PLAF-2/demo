import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShowRow } from "@/components/ui";
import { longDate } from "@/lib/format";
import { eventBySlug, showsOfEvent } from "@/lib/queries";

type P = { params: Promise<{ slug: string }> };
const load = async (p: P["params"]) => eventBySlug(decodeURIComponent((await p).slug));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: (await load(params))?.name };
}
export default async function EventPage({ params }: P) {
  const e = await load(params);
  if (!e) notFound();
  const shows = showsOfEvent(e.id);
  const days = [...new Set(shows.map((s) => s.date))];
  return (
    <div className="page">
      <h1>{e.name}</h1>
      <p className="sub">{longDate(e.start_date)}{e.end_date !== e.start_date && `부터 ${longDate(e.end_date)}까지`}, {e.venue}</p>
      <p className="sub">{shows.length}팀의 무대에 기록 {shows.reduce((n, s) => n + s.records, 0)}개가 모였어요.</p>
      {days.map((day) => (
        <section key={day} className="year"><h3>{Number(day.slice(5, 7))}.{Number(day.slice(8))}</h3><div>{shows.filter((s) => s.date === day).map((s) => <ShowRow key={s.id} s={s} lead="band" />)}</div></section>
      ))}
    </div>
  );
}

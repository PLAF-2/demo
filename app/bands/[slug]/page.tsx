import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, RecordPost, ShowRow, bandHref, inkVars } from "@/components/ui";
import { artUrl, inkOf } from "@/lib/ink";
import { logoOf } from "@/lib/logos";
import { bandBySlug, recordsOfBand, showsOfBand, type Show } from "@/lib/queries";

type P = { params: Promise<{ slug: string }> };
const load = async (p: P["params"]) => bandBySlug(decodeURIComponent((await p).slug));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: (await load(params))?.name };
}
export default async function BandPage({ params }: P) {
  const b = await load(params);
  if (!b) notFound();
  const years = new Map<string, Show[]>();
  for (const s of showsOfBand(b.id)) {
    const y = s.date.slice(0, 4);
    years.set(y, [...(years.get(y) ?? []), s]);
  }
  const logo = logoOf(b);
  const posts = recordsOfBand(b.id);
  const art = artUrl(b.name, inkOf(b.ink), 600, 600);
  const add = `${bandHref(b.slug)}/shows/new`;
  return (
    <div style={inkVars(b.ink)}>
      <section className="bandhero">
        <div className="bandhero-glow" aria-hidden style={{ backgroundImage: `url("${logo?.src ?? art}")` }} />
        <div className="bandhero-in">
          <div className="bandlogo" style={{ background: logo?.bg ?? "transparent" }}><img src={logo?.src ?? art} alt={logo ? `${b.name} 로고` : ""} /></div>
          <div>
            <p className="kicker">band folder</p>
            <h1>{b.name}</h1>
            {b.aliases.length > 0 && <p className="bandhero-alias">{b.aliases.join(" · ")}</p>}
            <p className="bandhero-sum">팬 <b>{b.fans}</b>명이 공연 <b>{b.shows}</b>번에 기록 <b>{b.records}</b>개를 올렸어요</p>
          </div>
        </div>
      </section>
      <div className="page">
        <div className="head"><h2>공연 기록</h2><Link href={add} className="btn">공연 기록 올리기</Link></div>
        {posts.length ? <div className="posts">{posts.map((r) => <RecordPost key={r.id} r={r} />)}</div>
          : <Empty title="첫 기록을 기다리고 있어요"><p>다녀온 공연의 사진이나 영상을 캡션과 함께 올리면 여기에 모여요.</p></Empty>}
        {years.size > 0 && <section className="showsec">
          <h2>공연 목록</h2>
          {[...years].map(([y, shows]) => <section key={y} className="year"><h3>{y}</h3><div>{shows.map((s) => <ShowRow key={s.id} s={s} />)}</div></section>)}
        </section>}
      </div>
    </div>
  );
}

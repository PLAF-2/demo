import Link from "next/link";
import { BandPoster, RecordPost } from "@/components/ui";
import { bands, recentRecords } from "@/lib/queries";

export default function Home() {
  const recent = recentRecords(8);
  const top = bands().slice(0, 12);
  const hero = [...recent].sort((a, b) => b.likes - a.likes).find((r) => r.photos.length) ?? recent[0];
  return (
    <>
      <section className={hero ? "hero" : "hero solo"}>
        <div>
          <p className="kicker">live archive</p>
          <form action="/bands" className="search" role="search">
            <h1><label htmlFor="q">어떤 밴드 공연에<br />다녀왔어요?</label></h1>
            <p className="hero-sub">그날 찍은 사진과 영상을 밴드별로 모아요.</p>
            <div><input id="q" name="q" placeholder="밴드 이름" autoComplete="off" /><button className="btn">찾기</button></div>
          </form>
        </div>
        {hero && (
          <div className="hero-card"><RecordPost r={hero} /></div>
        )}
      </section>
      {recent.length > 0 && <section className="page">
        <h2>방금 올라온 공연 기록</h2>
        <div className="posts">{recent.map((r) => <RecordPost key={r.id} r={r} />)}</div>
      </section>}
      {top.length > 0 && (
        <section className="page">
          <div className="head"><h2>밴드</h2><Link href="/bands/new" className="link-more">새 밴드 폴더</Link></div>
          <div className="posters">{top.map((b) => <BandPoster key={b.id} b={b} />)}</div>
        </section>
      )}
    </>
  );
}

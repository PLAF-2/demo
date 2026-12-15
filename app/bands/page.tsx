import type { Metadata } from "next";
import Link from "next/link";
import { BandPoster, Empty } from "@/components/ui";
import { bands, searchBands } from "@/lib/queries";

export const metadata: Metadata = { title: "밴드 찾기" };
export default async function Bands({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").trim().slice(0, 40);
  const list = q ? searchBands(q) : bands();
  const create = `/bands/new${q ? `?name=${encodeURIComponent(q)}` : ""}`;
  return (
    <div className="page">
      <div className="head"><h1>밴드 찾기</h1><Link href={create} className="btn">새 밴드 폴더</Link></div>
      <form className="search flat" role="search">
        <div><input name="q" aria-label="밴드 이름" defaultValue={q} placeholder="한글이나 영문 이름" autoComplete="off" /><button className="btn">찾기</button></div>
      </form>
      {list.length ? (
        <>
          <div className="posters">{list.map((b) => <BandPoster key={b.id} b={b} />)}</div>
          <p className="after">찾는 밴드가 없나요? <Link href={create}>밴드 폴더 만들기</Link></p>
        </>
      ) : (
        <Empty title={q ? `‘${q}’ 폴더가 아직 없어요` : "아직 밴드가 없어요"}>
          <p>폴더를 만들고 첫 기록을 남겨 보세요.</p>
          <Link className="btn" href={create}>밴드 폴더 만들기</Link>
        </Empty>
      )}
    </div>
  );
}

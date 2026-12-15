import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/forms";
import { Empty, RecordPost, Setlist, bandHref, eventHref, inkVars } from "@/components/ui";
import { toggleAttend } from "@/lib/actions";
import { getUser } from "@/lib/auth";
import { longDate, parts } from "@/lib/format";
import { didAttend, recordsOfShow, showById } from "@/lib/queries";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ already?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = showById((await params).id);
  return s ? { title: `${s.band} ${s.date.replaceAll("-", ".")} ${s.venue}` } : {};
}

export default async function ShowPage({ params, searchParams }: P) {
  const s = showById((await params).id);
  if (!s) notFound();
  const me = await getUser();
  const { already } = await searchParams;
  const records = recordsOfShow(s.id);
  const lists = records.filter((r) => r.setlist.length);
  const went = didAttend(me?.id, s.id);
  const mine = records.some((r) => r.user_id === me?.id);
  const d = parts(s.date);
  return (
    <div style={inkVars(s.ink)}>
      <section className="showhero">
        <div className="showhero-date"><span>{d.m}</span><span>{d.d}</span></div>
        <div className="showhero-in">
          <h1><Link href={bandHref(s.band_slug)}>{s.band}</Link></h1>
          {s.title && <p className="showhero-title">{s.title}</p>}
          <p>{longDate(s.date)}, {s.venue}</p>
          {s.event && <p><Link href={eventHref(s.event_slug!)}>{s.event}</Link></p>}
          <div className="actions">
            <Link className="btn" href={`/shows/${s.id}/record`}>이 공연 기록 올리기</Link>
            <Link className="btn ghost" href={`/me/tickets/new?show=${s.id}`}>내 티켓 만들기</Link>
            <form action={toggleAttend}>
              <input type="hidden" name="show" value={s.id} />
              {mine ? <span className="btn ghost done">갔어요 {s.attended}</span>
                : <Submit className={`btn ghost${went ? " done" : ""}`}>{went ? "갔어요" : "나도 이 공연 갔어요"} {s.attended}</Submit>}
            </form>
          </div>
        </div>
      </section>
      <div className="page showgrid">
        {already && <p className="notice">이미 등록된 공연이라 이 페이지로 왔어요. 여기에 사진과 영상을 함께 올려 주세요.</p>}
        {lists.length > 0 && (
          <section className="showlist">
            <h2>셋리스트</h2>
            <Setlist r={lists[0]} />
            <p className="meta"><span>{lists[0].nickname}의 기록, 공감 {lists[0].likes}</span></p>
            {lists.length > 1 && (
              <details><summary>다른 셋리스트 {lists.length - 1}개 보기</summary>
                {lists.slice(1).map((r) => <div key={r.id}><p className="meta"><b>{r.nickname}</b></p><Setlist r={r} /></div>)}
              </details>
            )}
          </section>
        )}
        <section>
          <h2>{records.length ? `공연 기록 ${records.length}` : "공연 기록"}</h2>
          {records.length ? <div className="posts">{records.map((r) => <RecordPost key={r.id} r={r} showShow={false} />)}</div>
            : <Empty title="아직 올라온 기록이 없어요"><p>그날 찍은 사진이나 영상을 처음으로 올려 주세요.</p></Empty>}
        </section>
      </div>
    </div>
  );
}

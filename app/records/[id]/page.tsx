import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SharePanel, VisitBeacon } from "@/components/card-panel";
import { Converting } from "@/components/converting";
import { Submit } from "@/components/forms";
import { Setlist, bandHref, inkVars } from "@/components/ui";
import { addComment, deleteComment, deleteRecord, report, toggleLike } from "@/lib/actions";
import { getUser } from "@/lib/auth";
import { ago, dotDate, longDate } from "@/lib/format";
import { commentsOf, didLike, recordById } from "@/lib/queries";
import { coverOf, isVideo } from "@/lib/media";
import { videoState } from "@/lib/video";
import { SITE_NAME, SITE_URL } from "@/lib/site";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; from?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const r = recordById((await params).id);
  if (!r) return {};
  const title = `${r.band} ${dotDate(r.date)} ${r.venue}`;
  const description = r.review.slice(0, 120) || `${r.nickname}의 공연 기록`;
  const images = [{ url: `/records/${r.id}/card`, width: 1080, height: 1350, alt: title }];
  return { title, description, openGraph: { title, description, images, siteName: SITE_NAME, type: "article" }, twitter: { card: "summary_large_image", title, description, images } };
}

export default async function RecordPage({ params, searchParams }: P) {
  const r = recordById((await params).id);
  if (!r) notFound();
  const q = await searchParams;
  const me = await getUser();
  const mine = me?.id === r.user_id;
  const comments = commentsOf(r.id);
  const hidden = <input type="hidden" name="record" value={r.id} />;
  return (
    <div className="page record" style={inkVars(r.ink)}>
      {q.from === "share" && <VisitBeacon id={r.id} />}
      <section className="record-media">
        {q.new && mine && <h2 className="made">공연 기록을 올렸어요</h2>}
        {r.photos.map((m, i) => isVideo(m)
          ? videoState(m) !== "ready" ? <Converting key={m} cover={`/uploads/${coverOf(m)}`} failed={videoState(m) === "failed"} />
          : <video key={m} src={`/uploads/${m}`} poster={`/uploads/${coverOf(m)}`} controls playsInline preload="metadata" />
          : <a key={m} href={`/uploads/${m}`} target="_blank"><img src={`/uploads/${m}`} alt={`공연 사진 ${i + 1}`} loading={i ? "lazy" : undefined} /></a>)}
      </section>
      <article>
        <h1><Link href={bandHref(r.band_slug)}>{r.band}</Link></h1>
        <p className="sub">{longDate(r.date)}, {r.venue}{r.event ? `, ${r.event}` : ""}</p>
        <p className="meta"><b>{r.nickname}</b><span>{ago(r.created_at)}</span>{r.seat && <span>{r.seat}</span>}</p>
        {r.review && <p className="review">{r.review}</p>}
        {r.setlist.length > 0 && <><h2>셋리스트</h2><Setlist r={r} /></>}
        {r.ticket_photo && <><h2>티켓</h2><img className="ticketimg" src={`/uploads/${r.ticket_photo}`} alt="티켓 사진" loading="lazy" /></>}

        <Link href={`/shows/${r.show_id}`} className="toshow"><b>이 공연의 다른 기록 보기</b><span>{r.band}, {r.venue}</span></Link>
        {mine && <Link href={`/me/tickets/new?show=${r.show_id}`} className="toshow"><b>이 공연을 내 티켓으로 만들기</b><span>티켓은 내 페이지에서만 보여요</span></Link>}
        <SharePanel id={r.id} text={`${r.band} ${dotDate(r.date)} ${r.venue}, 공연 기록을 올렸어요`} url={`${SITE_URL}/records/${r.id}?from=share`} />
        <div className="actions social">
          <form action={toggleLike}>{hidden}<Submit className={`btn ghost${didLike(me?.id, r.id) ? " done" : ""}`}>공감 {r.likes}</Submit></form>
          {mine ? <>
            <Link className="btn ghost" href={`/records/${r.id}/edit`}>고치기</Link>
            <details className="confirm"><summary className="btn ghost">지우기</summary><form action={deleteRecord}>{hidden}<p>사진, 동영상, 댓글까지 지워지고 되돌릴 수 없어요.</p><Submit className="btn danger">기록 지우기</Submit></form></details>
          </> : <form action={report}>{hidden}<button className="link">신고</button></form>}
        </div>

        <section className="comments">
          <h2>댓글 {comments.length || ""}</h2>
          {comments.map((c) => (
            <div key={c.id} className="comment">
              <div className="meta"><b>{c.nickname}</b><span>{ago(c.created_at)}</span>
                <form action={c.user_id === me?.id ? deleteComment : report}>{hidden}<input type="hidden" name="comment" value={c.id} /><button className="link">{c.user_id === me?.id ? "지우기" : "신고"}</button></form>
              </div>
              <p>{c.body}</p>
            </div>
          ))}
          {me ? (
            <form action={addComment} className="commentform">{hidden}
              <input name="body" required maxLength={300} aria-label="댓글" placeholder="같이 있었다면 한마디" autoComplete="off" /><Submit>남기기</Submit>
            </form>
          ) : <p className="after"><Link href={`/login?next=${encodeURIComponent(`/records/${r.id}`)}`}>로그인</Link>하면 댓글을 남길 수 있어요.</p>}
        </section>
      </article>
    </div>
  );
}

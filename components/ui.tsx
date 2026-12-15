import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { artUrl, inkOf } from "@/lib/ink";
import { parts } from "@/lib/format";
import { dotDate } from "@/lib/format";
import { coverOf, isVideo } from "@/lib/media";
import { logoOf } from "@/lib/logos";
import type { Band, Rec, Show } from "@/lib/queries";

export const inkVars = (n: number) => ({ "--a": inkOf(n).a, "--b": inkOf(n).b }) as CSSProperties;
export const bandHref = (slug: string) => `/bands/${encodeURIComponent(slug)}`;
export const eventHref = (slug: string) => `/events/${encodeURIComponent(slug)}`;

/** 공연 기록 한 건: 대표 사진(동영상이면 대표 그림)과 캡션 */
export function RecordPost({ r, showShow = true }: { r: Rec; showShow?: boolean }) {
  const first = r.photos[0];
  const videos = r.photos.filter(isVideo).length;
  return (
    <Link href={`/records/${r.id}`} className="post" style={inkVars(r.ink)}>
      <div className="post-media">
        {first ? <img src={`/uploads/${coverOf(first)}`} alt="" loading="lazy" /> : <img src={artUrl(r.band + r.show_id, inkOf(r.ink), 600, 750)} alt="" loading="lazy" />}
        {first && isVideo(first) && <span className="post-play" aria-label="동영상">▶</span>}
        {r.photos.length > 1 && <span className="post-n">{videos ? `영상 ${videos} · ` : ""}{r.photos.length}개</span>}
      </div>
      <div className="post-body">
        {showShow && <p className="post-show"><b>{r.band}</b> {dotDate(r.date)} {r.venue}</p>}
        {r.review && <p className="post-cap">{r.review}</p>}
        <p className="post-meta"><span>{r.nickname}</span><span>♡ {r.likes}{r.comments > 0 && <> · 댓글 {r.comments}</>}</span></p>
      </div>
    </Link>
  );
}

export function BandPoster({ b }: { b: Band }) {
  return (
    <Link href={bandHref(b.slug)} className="poster" style={inkVars(b.ink)}>
      {logoOf(b) ? <img src={logoOf(b)!.src} alt={`${b.name} 로고`} loading="lazy" /> : <img src={artUrl(b.name, inkOf(b.ink), 400, 400)} alt="" loading="lazy" />}
      <div>
        <strong className={b.name.length > 10 ? "long" : undefined}>{b.name}</strong>
        <p>공연 {b.shows}, 기록 {b.records}</p>
      </div>
    </Link>
  );
}

export function ShowRow({ s, lead = "date" }: { s: Show; lead?: "date" | "band" }) {
  const d = parts(s.date);
  return (
    <Link href={`/shows/${s.id}`} className="showrow" style={inkVars(s.ink)}>
      <span className={lead === "date" ? "showrow-date" : "showrow-band"}>{lead === "date" ? d.md : s.band}</span>
      <span className="showrow-main">
        <b>{lead === "date" ? (s.title ?? s.event ?? s.venue) : (s.title ?? s.venue)}</b>
        <span>{lead === "date"
          ? [s.title && s.event, (s.title || s.event) && s.venue, `${d.day}요일`].filter(Boolean).join(", ")
          : `${d.y}.${d.md} ${d.day}요일`}</span>
      </span>
      <span className="showrow-count">
        <span>기록 <b>{s.records}</b></span>
        <span>갔어요 <b>{s.attended}</b></span>
      </span>
    </Link>
  );
}

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="empty"><p className="empty-title">{title}</p>{children}</div>
);

export function Setlist({ r }: { r: Pick<Rec, "setlist"> }) {
  const first = r.setlist.findIndex((s) => s.encore);
  return (
    <ol className="sheet">
      {r.setlist.map((s, i) => <li key={i} className={i === first ? "encore" : undefined}>{s.title}</li>)}
    </ol>
  );
}

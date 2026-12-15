// 웃음표처럼 사진 한 장이 티켓이 된다. 서버와 브라우저(공연 추가 미리보기) 양쪽에서 쓴다.
import { artUrl, inkOf } from "@/lib/ink";
import { CENTER, bars, posStyle, stubDate, ticketNo, type Theme, type TicketData } from "@/lib/ticket";

export function Ticket({ t, theme = "dream", className = "" }: { t: TicketData; theme?: Theme; className?: string }) {
  const ink = inkOf(t.ink);
  const d = stubDate(t.date);
  const pic = t.photo
    ? <div className="tk-pic"><img className="tk-photo" src={t.photo} alt="" style={posStyle(t.pos ?? CENTER)} draggable={false} /></div>
    : t.logo
      ? <div className="tk-pic is-logo" style={{ background: t.logo.bg }}><img src={t.logo.src} alt="" /></div>
      : <div className="tk-pic"><img className="tk-photo" src={artUrl(t.band + t.id, ink, 600, 400)} alt="" /></div>;
  return (
    <div className={`tk tk-${theme} ${className}`} style={{ "--a": ink.a, "--b": ink.b } as React.CSSProperties}>
      <div className="tk-in">
        <div className="tk-art">
          {pic}
          <div className="tk-text">
            {t.title && <span className="tk-band">{t.band}</span>}
            <b className="tk-title">{t.title ?? t.band}</b>
            <span className="tk-venue">{t.venue}</span>
          </div>
        </div>
        <div className="tk-stub">
          <span className="tk-label">DATE</span>
          <b className="tk-y">{d.y}</b>
          <b className="tk-md">{d.md}</b>
          <span className="tk-time">{t.time ?? " "}</span>
          <span className="tk-bars" aria-hidden>{bars(t.id).map((w, i) => <i key={i} style={{ width: `${w * 0.12}cqw` }} />)}</span>
          <span className="tk-no">{ticketNo(t.no)}</span>
        </div>
      </div>
    </div>
  );
}

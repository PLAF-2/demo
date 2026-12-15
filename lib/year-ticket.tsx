// 이미지로 저장하는 티켓. 화면용 components/ticket.tsx와 같은 모양을 satori로 그린다.
import { INK, clean, cut, fit, logoPicture, picture } from "./card.tsx";
import { inkOf } from "./ink.ts";
import type { TicketRow as Rec } from "./queries.ts";
import { bars, parsePos, stubDate, ticketNo, type Theme } from "./ticket.ts";
import { logoOf } from "./logos.ts";

export { THEMES, asTheme, type Theme } from "./ticket.ts";
/** 티켓 한 장의 기준 크기. 모음 이미지에서는 k로 줄여 쓴다. */
export const TW = 1000, TH = 400;
const MAIN = 790, PAPER_PIC = 300;

/** 티켓에 넣을 그림을 미리 만든다. 사진이 없으면 밴드 로고, 로고도 없으면 생성 그림. */
export async function ticketPicture(r: Rec, theme: Theme, k = 1) {
  const ink = inkOf(r.ink);
  const h = Math.round(TH * k);
  const logo = !r.photos.length && logoOf(r);
  if (logo) return { logo: true, src: await logoPicture(logo, h) };
  const w = Math.round((theme === "paper" ? PAPER_PIC : MAIN) * k);
  return { logo: false, src: await picture(r, ink, w, h, theme === "dream", parsePos(r.pos)) };
}

export function YearTicket({ r, no, theme, img, k = 1, hole }: {
  r: Rec; no: number; theme: Theme; img: { logo: boolean; src: string | null }; k?: number; hole: string;
}) {
  const ink = inkOf(r.ink);
  const px = (n: number) => Math.round(n * k);
  const d = stubDate(r.date);
  const paper = theme === "paper";
  const title = r.event ?? r.show_title;
  const head = title ?? r.band;
  const logo = img.logo && img.src;
  const textW = paper ? 410 : logo ? 360 : 680;
  const words = (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {title ? <span style={{ fontFamily: "Serif", fontStyle: "italic", fontSize: px(32), lineHeight: 1.1, color: paper ? ink.a : ink.b }}>{cut(clean(r.band), 28)}</span> : null}
      <span style={{ fontSize: px(fit(head, textW, 64, 30)), fontWeight: 800, lineHeight: 1.18, letterSpacing: -1, marginTop: px(4), color: paper ? INK : "#fff" }}>{cut(clean(head), paper || logo ? 22 : 34)}</span>
      <span style={{ fontSize: px(25), marginTop: px(8), color: paper ? "#4A4366" : "rgba(255,255,255,0.86)" }}>{cut(clean(r.venue), paper || logo ? 20 : 34)}</span>
    </div>
  );
  const hl = (top: number) => <div style={{ position: "absolute", left: px(MAIN - 18), top: px(top), width: px(36), height: px(36), borderRadius: px(18), background: hole }} />;
  const stubInk = paper ? "#fff" : INK;
  return (
    <div style={{ width: px(TW), height: px(TH), display: "flex", position: "relative", borderRadius: px(34), overflow: "hidden", fontFamily: "Body", fontWeight: 600, wordBreak: "keep-all" }}>
      {paper ? (
        <div style={{ width: px(MAIN), height: px(TH), display: "flex", background: "#F7F3FF" }}>
          {img.src ? <img src={img.src} width={px(PAPER_PIC)} height={px(TH)} style={{ objectFit: "cover" }} /> : null}
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: `0 ${px(40)}px`, width: px(MAIN - PAPER_PIC) }}>{words}</div>
        </div>
      ) : (
        <div style={{ width: px(MAIN), height: px(TH), display: "flex", position: "relative", background: ink.a }}>
          {logo
            ? <img src={img.src!} width={px(TH)} height={px(TH)} style={{ position: "absolute", right: 0, top: 0 }} />
            : img.src ? <img src={img.src} width={px(MAIN)} height={px(TH)} /> : null}
          <div style={{ position: "absolute", left: 0, top: 0, width: px(MAIN), height: px(TH), display: "flex",
            backgroundImage: logo
              ? `linear-gradient(to right, ${ink.a} 47%, ${ink.a}00 62%)`
              : `radial-gradient(circle at 86% 8%, rgba(255,226,250,0.42), rgba(255,226,250,0) 42%), linear-gradient(to top, rgba(12,8,32,0.82) 6%, rgba(12,8,32,0) 66%)` }} />
          <div style={{ position: "absolute", left: px(48), bottom: px(40), display: "flex" }}>{words}</div>
        </div>
      )}
      <div style={{ width: px(TW - MAIN), height: px(TH), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        background: paper ? ink.a : ink.b, color: stubInk, borderLeft: `${Math.max(2, px(3))}px dashed ${paper ? "rgba(255,255,255,0.45)" : "rgba(27,21,53,0.3)"}` }}>
        <span style={{ fontSize: px(15), fontWeight: 800, letterSpacing: px(5), opacity: 0.72 }}>DATE</span>
        <span style={{ fontSize: px(40), fontWeight: 800, lineHeight: 1.05, marginTop: px(10) }}>{d.y}</span>
        <span style={{ fontSize: px(46), fontWeight: 800, lineHeight: 1.05, letterSpacing: -1 }}>{d.md}</span>
        <span style={{ fontSize: px(24), height: px(34), marginTop: px(4) }}>{r.time ?? ""}</span>
        <div style={{ display: "flex", alignItems: "stretch", height: px(44), gap: px(3), marginTop: px(12) }}>
          {bars(r.id).map((w, i) => <div key={i} style={{ width: Math.max(1, px(w * 1.25)), background: stubInk }} />)}
        </div>
        <span style={{ fontSize: px(15), fontWeight: 600, letterSpacing: px(3), marginTop: px(12), opacity: 0.8 }}>{ticketNo(no)}</span>
      </div>
      {hl(-18)}
      {hl(TH - 18)}
    </div>
  );
}

import { ImageResponse } from "next/og";
import { getUser } from "@/lib/auth";
import { NIGHT, fonts } from "@/lib/card";
import { yearTickets } from "@/lib/queries";
import { TH, TW, YearTicket, asTheme, ticketPicture } from "@/lib/year-ticket";

/** 내 티켓 한 장: /me/ticket?id=기록&theme=dream */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const me = await getUser();
  if (!me) return new Response(null, { status: 401 });
  for (const list of yearTickets(me.id).values()) {
    const r = list.find((x) => x.id === q.get("id"));
    if (!r) continue;
    const theme = asTheme(q.get("theme"));
    const pad = 56;
    return new ImageResponse(
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: NIGHT }}>
        <YearTicket r={r} no={r.no} theme={theme} img={await ticketPicture(r, theme)} hole={NIGHT} />
      </div>,
      { width: TW + pad * 2, height: TH + pad * 2, fonts: await fonts(), headers: { "Cache-Control": "private, no-cache" } });
  }
  return new Response(null, { status: 404 });
}

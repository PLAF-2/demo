import { ImageResponse } from "next/og";
import { getUser } from "@/lib/auth";
import { DISPLAY, NIGHT, SKY, Sign, fit, fonts } from "@/lib/card";
import { yearTickets } from "@/lib/queries";
import { TH, TW, YearTicket, asTheme, ticketPicture } from "@/lib/year-ticket";

/** 한 해 모음 이미지: /me/year?year=2026&theme=dream. 8장까지는 한 줄, 넘으면 두 줄로 세운다. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const me = await getUser();
  if (!me) return new Response(null, { status: 401 });
  const year = q.get("year") ?? "";
  const list = yearTickets(me.id).get(year)?.slice(0, 60);
  if (!list) return new Response(null, { status: 404 });
  const theme = asTheme(q.get("theme"));
  const W = 1080, pad = 56, gap = 26;
  const cols = list.length > 8 ? 2 : 1;
  const k = (W - pad * 2 - gap * (cols - 1)) / cols / TW;
  const h = Math.round(TH * k);
  const rows = Math.ceil(list.length / cols);
  const head = 300, foot = 110;
  const imgs = await Promise.all(list.map((r) => ticketPicture(r, theme, k)));
  const bands = new Set(list.map((r) => r.band_slug)).size;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: NIGHT, backgroundImage: SKY, color: "#F3EEFF", padding: `0 ${pad}px`, fontFamily: "Body", fontWeight: 600 }}>
      <div style={{ height: head, display: "flex", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 40 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontFamily: "Serif", fontStyle: "italic", fontSize: 40, color: "#D9CCFF" }}>my live tickets</span>
          <span style={{ fontFamily: DISPLAY, fontSize: 170, lineHeight: 1 }}>{year}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 30, lineHeight: 1.4 }}>
          <span style={{ fontWeight: 800, fontSize: fit(me.nickname, 400, 42, 26) }}>{me.nickname}</span>
          <span style={{ color: "#CFC6F2" }}>{`공연 ${list.length}번, 밴드 ${bands}팀`}</span>
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap }}>
        {list.map((r, i) => <YearTicket key={r.id} r={r} no={r.no} theme={theme} img={imgs[i]} k={k} hole={NIGHT} />)}
      </div>
      <div style={{ height: foot, display: "flex", alignItems: "center", justifyContent: "flex-end" }}><Sign color="#F3EEFF" /></div>
    </div>,
    { width: W, height: head + rows * h + (rows - 1) * gap + foot, fonts: await fonts(), headers: { "Cache-Control": "private, no-cache" } },
  );
}

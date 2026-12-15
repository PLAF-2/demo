import { ImageResponse } from "next/og";
import { DISPLAY, NIGHT, SKY, Sign, clean, cut, fit, fonts, picture } from "@/lib/card";
import { parts } from "@/lib/format";
import { inkOf, type Ink } from "@/lib/ink";
import { recordById, type Rec } from "@/lib/queries";

const TEXT = "#F3EEFF", SOFT = "#CFC6F2";

function Poster({ r, ink, img }: { r: Rec; ink: Ink; img: string }) {
  const line = cut(clean(r.review), 62);
  const d = parts(r.date);
  return (
    <div style={{ width: 1080, height: 1350, display: "flex", flexDirection: "column", background: NIGHT, backgroundImage: SKY, color: TEXT, fontFamily: "Body", fontWeight: 600, wordBreak: "keep-all", padding: 56 }}>
      <div style={{ display: "flex", position: "relative", borderRadius: 40, overflow: "hidden" }}>
        <img src={img} width={968} height={700} style={{ objectFit: "cover" }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: 968, height: 700, display: "flex", backgroundImage: "radial-gradient(circle at 84% 10%, rgba(255,226,250,0.45), rgba(255,226,250,0) 40%), linear-gradient(to top, rgba(12,8,32,0.6), rgba(12,8,32,0) 45%)" }} />
        <div style={{ position: "absolute", left: 40, bottom: 34, display: "flex", fontFamily: "Serif", fontStyle: "italic", fontSize: 44, color: ink.b }}>{`${d.y}.${String(d.m).padStart(2, "0")}.${String(d.d).padStart(2, "0")}`}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "44px 8px 0" }}>
        <div style={{ display: "flex", flexShrink: 0, fontFamily: DISPLAY, fontWeight: 700, fontSize: fit(r.band, 950, 130, 60), lineHeight: 1.1 }}>{r.band}</div>
        <div style={{ display: "flex", flexShrink: 0, fontSize: 34, marginTop: 14, color: SOFT }}>{cut(clean([r.event ?? r.show_title, r.venue].filter(Boolean).join(", ")), 44)}</div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", width: 720, fontSize: 31, lineHeight: 1.5 }}>
            {line ? <span>{line}</span> : null}
            <span style={{ color: ink.b, fontWeight: 800 }}>{r.nickname}</span>
          </div>
          <Sign color={TEXT} />
        </div>
      </div>
    </div>
  );
}

function Setlist({ r, ink }: { r: Rec; ink: Ink }) {
  const songs = r.setlist.slice(0, 28);
  const two = songs.length > 14;
  const half = two ? Math.ceil(songs.length / 2) : songs.length;
  const size = two ? 33 : Math.min(48, Math.floor(800 / songs.length / 1.36));
  const first = songs.findIndex((s) => s.encore);
  const column = (from: number, to: number) => (
    <div style={{ display: "flex", flexDirection: "column", width: two ? 410 : 840 }}>
      {songs.slice(from, to).map((s, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column" }}>
          {from + i === first ? <div style={{ display: "flex", fontFamily: "Serif", fontStyle: "italic", fontSize: size * 0.8, color: ink.b, borderTop: `2px solid ${ink.b}`, marginTop: 14, paddingTop: 6 }}>encore</div> : null}
          <div style={{ display: "flex", fontSize: size, lineHeight: 1.38, fontWeight: 700 }}>
            <span style={{ width: size * 1.5, color: ink.b, fontFamily: "Serif" }}>{from + i + 1}</span>
            <span>{cut(clean(s.title), two ? 12 : 22)}</span>
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ width: 1080, height: 1350, display: "flex", background: NIGHT, backgroundImage: SKY, fontFamily: "Body", fontWeight: 600, wordBreak: "keep-all", color: TEXT, padding: 64 }}>
      <div style={{ display: "flex", flexDirection: "column", width: 952, height: 1222, background: "rgba(255,255,255,0.07)", border: "2px solid rgba(255,255,255,0.18)", borderRadius: 44, padding: "64px 52px 40px" }}>
        <span style={{ fontFamily: "Serif", fontStyle: "italic", fontSize: 36, color: ink.b }}>setlist</span>
        <div style={{ display: "flex", fontFamily: DISPLAY, fontWeight: 700, fontSize: fit(r.band, 840, 96, 48), lineHeight: 1.1 }}>{r.band}</div>
        <div style={{ display: "flex", fontSize: 29, marginTop: 12, marginBottom: 34, color: SOFT }}>{cut(clean(`${r.date.replaceAll("-", ".")} ${r.venue}`), 44)}</div>
        <div style={{ display: "flex", justifyContent: "space-between", flex: 1 }}>{column(0, half)}{two ? column(half, songs.length) : null}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 26, fontWeight: 800 }}>{r.nickname}</span>
          <Sign color={TEXT} />
        </div>
      </div>
    </div>
  );
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = recordById((await params).id);
  if (!r) return new Response(null, { status: 404 });
  // 티켓은 개인 페이지에만 있다. 공연 기록의 공유 그림은 사진 포스터(셋리스트가 있으면 셋리스트도)
  const style = new URL(req.url).searchParams.get("style") === "setlist" && r.setlist.length ? "setlist" : "poster";
  const ink = inkOf(r.ink);
  const opts = { fonts: await fonts(), headers: { "Cache-Control": "no-cache" } };
  if (style === "setlist") return new ImageResponse(<Setlist r={r} ink={ink} />, { width: 1080, height: 1350, ...opts });
  return new ImageResponse(<Poster r={r} ink={ink} img={await picture(r, ink, 968, 700, true)} />, { width: 1080, height: 1350, ...opts });
}

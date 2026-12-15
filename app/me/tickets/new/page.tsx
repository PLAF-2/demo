import type { Metadata } from "next";
import { TicketForm } from "@/components/forms";
import { requireUser } from "@/lib/auth";
import { logoOf } from "@/lib/logos";
import { bands, showById, ticketCount } from "@/lib/queries";

export const metadata: Metadata = { title: "티켓 만들기" };
/** 내 티켓 만들기. 공연 페이지에서 오면(?show=) 밴드·날짜·공연장을 미리 채운다. */
export default async function NewTicket({ searchParams }: { searchParams: Promise<{ show?: string; band?: string }> }) {
  const q = await searchParams;
  const me = await requireUser(`/me/tickets/new${q.show ? `?show=${encodeURIComponent(q.show)}` : ""}`);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
  const list = bands().sort((a, b) => a.name.localeCompare(b.name, "ko")).map((b) => ({ id: b.id, name: b.name, ink: b.ink, logo: logoOf(b) }));
  const s = q.show ? showById(q.show) : undefined;
  const init = s
    ? { band: s.band_id, date: s.date, time: s.time ?? "", venue: s.venue, title: s.title ?? s.event ?? "", show: s.id }
    : { band: list.find((b) => b.id === q.band)?.id ?? list[0]?.id ?? "", date: today, time: "", venue: "", title: "", show: "" };
  return (
    <div className="page showpage">
      <p className="kicker">my live tickets</p>
      <h1>티켓 만들기</h1>
      <p className="sub">다녀온 공연의 사진 한 장으로 나만의 티켓을 만들어요. 내 페이지에 한 해씩 모여요.</p>
      <TicketForm bands={list} init={init} nextNo={ticketCount(me.id) + 1} today={today} />
    </div>
  );
}

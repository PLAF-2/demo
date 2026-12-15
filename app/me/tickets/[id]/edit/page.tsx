import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TicketForm } from "@/components/forms";
import { requireUser } from "@/lib/auth";
import { logoOf } from "@/lib/logos";
import { bands, ticketOf } from "@/lib/queries";

export const metadata: Metadata = { title: "티켓 고치기" };
export default async function EditTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser(`/me/tickets/${encodeURIComponent(id)}/edit`);
  const t = ticketOf(me.id, id);
  if (!t) notFound();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
  const list = bands().sort((a, b) => a.name.localeCompare(b.name, "ko")).map((b) => ({ id: b.id, name: b.name, ink: b.ink, logo: logoOf(b) }));
  return (
    <div className="page showpage">
      <p className="kicker">my live tickets</p>
      <h1>티켓 고치기</h1>
      <p className="sub">사진을 끌어서 얼굴이 잘 보이게 맞추고, 아래 막대로 확대할 수 있어요.</p>
      <TicketForm bands={list} nextNo={t.no} today={today} edit={{ id: t.id, photo: t.photo, pos: t.pos }}
        init={{ band: t.band_id, date: t.date, time: t.time ?? "", venue: t.venue, title: t.show_title ?? "", show: t.show_id ?? "" }} />
    </div>
  );
}

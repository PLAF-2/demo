import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordForm } from "@/components/record-form";
import { inkVars } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { recordById } from "@/lib/queries";

export const metadata: Metadata = { title: "기록 고치기" };
export default async function EditRecord({ params }: { params: Promise<{ id: string }> }) {
  const r = recordById((await params).id);
  if (!r) notFound();
  const me = await requireUser(`/records/${r.id}/edit`);
  if (me.id !== r.user_id) notFound();
  return (
    <div className="page narrow" style={inkVars(r.ink)}>
      <p className="kicker">{r.band}</p>
      <h1>기록 고치기</h1>
      <RecordForm show={r.show_id} initial={{ id: r.id, media: r.photos, caption: r.review }} />
    </div>
  );
}

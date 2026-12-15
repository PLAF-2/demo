import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecordForm } from "@/components/record-form";
import { inkVars } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { longDate } from "@/lib/format";
import { showById } from "@/lib/queries";

export const metadata: Metadata = { title: "공연 기록 올리기" };
export default async function NewRecord({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ already?: string }> }) {
  const s = showById((await params).id);
  if (!s) notFound();
  await requireUser(`/shows/${s.id}/record`);
  return (
    <div className="page narrow" style={inkVars(s.ink)}>
      {(await searchParams).already && <p className="notice">이미 등록된 공연이라 여기에 이어서 올려요.</p>}
      <p className="kicker">{s.band}</p>
      <h1>그날을 남겨 주세요</h1>
      <p className="sub">{longDate(s.date)}, {s.venue}. 찍어 온 사진과 동영상에 하고 싶은 말을 붙여 올려요.</p>
      <RecordForm show={s.id} />
    </div>
  );
}

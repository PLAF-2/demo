import type { Metadata } from "next";
import { BandForm } from "@/components/forms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "밴드 폴더 만들기" };
export default async function NewBand({ searchParams }: { searchParams: Promise<{ name?: string }> }) {
  const name = String((await searchParams).name ?? "").slice(0, 40);
  await requireUser(`/bands/new${name ? `?name=${encodeURIComponent(name)}` : ""}`);
  return <div className="page narrow"><h1>새 밴드 폴더</h1><p className="sub">이름을 적으면 이미 있는 비슷한 폴더를 먼저 찾아 드려요.</p><BandForm name={name} /></div>;
}

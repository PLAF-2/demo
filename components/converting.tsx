"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** MP4로 바꾸는 동안 보여 주는 화면. 끝났는지 가끔 다시 본다. */
export function Converting({ cover, failed }: { cover: string; failed: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (failed) return;
    const t = setInterval(() => router.refresh(), 8000);
    return () => clearInterval(t);
  }, [failed, router]);
  return (
    <div className="converting" role="status">
      <img src={cover} alt="" />
      <p>{failed ? "이 동영상은 재생할 수 있게 바꾸지 못했어요. MP4로 다시 올려 주세요." : "재생할 수 있게 바꾸는 중이에요. 끝나면 여기에 나타나요."}</p>
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/actions";

/** 공연 기록 공유: X에 올리기, 링크 복사 */
export function SharePanel({ id, text, url }: { id: string; text: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const share = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  return (
    <div className="actions share">
      <a className="btn" href={share} target="_blank" rel="noreferrer" onClick={() => track("share", id)}>X에 올리기</a>
      <button type="button" className="btn ghost" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); track("share", id); setTimeout(() => setCopied(false), 2000); }}>{copied ? "복사했어요" : "링크 복사"}</button>
    </div>
  );
}

/** 공유 링크(?from=share)로 들어온 방문을 한 번 센다. */
export function VisitBeacon({ id }: { id: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track("visit", id);
  }, [id]);
  return null;
}

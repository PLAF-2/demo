"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MAX_MEDIA, VIDEO_ACCEPT, coverOf, isVideo, videoKind } from "@/lib/media";

type Media = { key: string; thumb: string; video: boolean; value: string | Blob; poster?: Blob | null };
type Initial = { id: string; media: string[]; caption: string };

/** 올리기 전에 긴 변을 2000px로 줄인다. (F3-1) */
export async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.85));
}

/** 동영상에서 대표 그림 한 장을 뽑는다. 브라우저가 못 여는 영상이면 null이고, 그때는 서버가 뽑는다. */
async function still(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  const until = (ev: string) => new Promise<void>((ok, no) => {
    v.addEventListener(ev, () => ok(), { once: true });
    v.addEventListener("error", () => no(new Error(ev)), { once: true });
    setTimeout(() => no(new Error("timeout")), 8000);
  });
  v.muted = true; v.playsInline = true; v.preload = "auto";
  try {
    const ready = until("loadeddata");
    v.src = url; v.load();
    await ready;
    const seeked = until("seeked");
    v.currentTime = Math.min(1, (v.duration || 2) / 3);
    await seeked;
    if (!v.videoWidth) return null;
    const c = document.createElement("canvas");
    const k = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  } catch { return null; }
  finally { URL.revokeObjectURL(url); }
}

const post = async (url: string, body: unknown = {}) => {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const d = await r?.json().catch(() => null);
  if (!r?.ok || !d) throw new Error(d?.error ?? "연결이 끊겼어요. 확인하고 다시 눌러 주세요.");
  return d;
};
const sendPart = (url: string, body: Blob, onSent: (n: number) => void) => new Promise<void>((ok, no) => {
  const x = new XMLHttpRequest();
  x.open("PUT", url);
  x.upload.onprogress = (ev) => onSent(ev.loaded);
  x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : no(new Error(String(x.status))));
  x.onerror = () => no(new Error("network"));
  x.send(body);
});
/** 큰 동영상을 조각으로 나눠 세 개씩 보낸다. 끊기면 그 조각만 다시 보낸다. */
async function sendVideo(file: File, onSent: (n: number) => void): Promise<string> {
  const { name, part, urls }: { name: string; part: number; urls: string[] } = await post("/api/videos", { name: file.name, type: file.type, size: file.size });
  const sent = urls.map(() => 0);
  const mark = (i: number, n: number) => { sent[i] = n; onSent(sent.reduce((a, b) => a + b, 0)); };
  let next = 0, stop = false;
  const worker = async () => {
    while (!stop && next < urls.length) {
      const i = next++, piece = file.slice(i * part, (i + 1) * part);
      for (let tries = 0; ; tries++) {
        try { await sendPart(urls[i], piece, (n) => mark(i, Math.min(n, piece.size))); mark(i, piece.size); break; }
        catch {
          mark(i, 0);
          if (stop || tries >= 5) { stop = true; throw new Error("동영상을 올리다가 연결이 끊겼어요. 다시 눌러 주세요."); }
          await new Promise((r) => setTimeout(r, 1000 * 2 ** tries));
        }
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await post(`/api/videos/${name}`);
  return name;
}

export function RecordForm({ show, initial }: { show: string; initial?: Initial }) {
  const router = useRouter();
  const key = useRef(1);
  const [media, setMedia] = useState<Media[]>(() => (initial?.media ?? []).map((m) => ({ key: m, thumb: `/uploads/${coverOf(m)}`, video: isVideo(m), value: m })));
  const [caption, setCaption] = useState(initial?.caption ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState(0);
  const sentAs = useRef(new Map<string, string>());

  async function add(files: FileList | null) {
    const list = [...(files ?? [])].slice(0, MAX_MEDIA - media.length);
    setReading(true);
    setError("");
    const out: Media[] = [];
    for (const f of list) {
      try {
        const kind = videoKind(f.name, f.type);
        if (kind) {
          if (f.size > kind.max) { setError(`${f.name}은(는) 너무 커요. ${kind.convert ? "이 형식은 1GB" : "동영상은 2GB"}까지 올릴 수 있어요.`); continue; }
          const poster = kind.convert ? null : await still(f);
          out.push({ key: `n${key.current++}`, thumb: poster ? URL.createObjectURL(poster) : "", video: true, value: f, poster });
        } else {
          const blob = await shrink(f);
          out.push({ key: `n${key.current++}`, thumb: URL.createObjectURL(blob), video: false, value: blob });
        }
      } catch {
        setError(`${f.name}은(는) 열 수 없는 파일이에요. 사진은 JPG·PNG, 동영상은 MP4·MOV·MKV·AVI 같은 형식으로 올려 주세요.`);
      }
    }
    setReading(false);
    setMedia((x) => [...x, ...out].slice(0, MAX_MEDIA));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!media.length) return setError("사진이나 동영상을 하나 이상 올려 주세요.");
    setBusy(true);
    setError("");
    setProgress(0);
    // 올리는 동안 폰 화면이 꺼지지 않게 한다. 안 되는 브라우저면 넘어간다.
    const lock = await navigator.wakeLock?.request("screen").catch(() => null);
    try {
      const size = (m: Media) => (typeof m.value === "string" ? 0 : m.value.size);
      const total = media.reduce((n, m) => n + size(m), 0) || 1;
      let done = 0;
      const f = new FormData();
      if (initial) f.set("record", initial.id);
      f.set("show", show);
      f.set("caption", caption);
      for (const m of media) {
        if (m.video && m.value instanceof File) {
          const name = sentAs.current.get(m.key) ?? await sendVideo(m.value, (n) => setProgress(Math.min(99, Math.floor(((done + n) / total) * 100))));
          sentAs.current.set(m.key, name); // 다시 눌러도 이미 보낸 동영상은 또 보내지 않는다
          f.append("media", name);
          if (m.poster) f.append(`poster:${name}`, m.poster, "poster.jpg");
        } else if (typeof m.value === "string") f.append("media", m.value);
        else f.append("media", m.value, "photo.jpg");
        done += size(m);
      }
      setProgress(100);
      const r = await fetch("/api/records", { method: "POST", body: f }).catch(() => null);
      const data: { id?: string; error?: string } = (await r?.json().catch(() => null)) ?? {};
      if (!r?.ok || !data.id) throw new Error(data.error ?? "저장하지 못했어요. 다시 눌러 주세요.");
      router.push(`/records/${data.id}${initial ? "" : "?new=1"}`);
      router.refresh();
    } catch (err) {
      setBusy(false);
      setError((err as Error).message);
    } finally { lock?.release().catch(() => {}); }
  }

  return (
    <form onSubmit={submit} className="form wide">
      <fieldset>
        <legend>사진·동영상 <em>{media.length}/{MAX_MEDIA}</em></legend>
        <div className="photos">
          {media.map((m, i) => (
            <div key={m.key} className={`photo${m.video ? " is-video" : ""}`}>
              {m.thumb ? <img src={m.thumb} alt={`${m.video ? "동영상" : "사진"} ${i + 1}`} /> : <span className="noposter">{m.value instanceof File ? m.value.name : ""}</span>}
              {i === 0 && <span className="tag">대표</span>}
              {i > 0 && <button type="button" className="photo-first" onClick={() => setMedia((x) => [m, ...x.filter((y) => y !== m)])}>맨 앞으로</button>}
              <button type="button" className="photo-x" aria-label={`${i + 1}번째 빼기`} onClick={() => setMedia((x) => x.filter((y) => y !== m))}>×</button>
            </div>
          ))}
          {media.length < MAX_MEDIA && (
            <label className="drop">{reading ? "읽는 중…" : <>사진·동영상<br />고르기</>}
              <input type="file" accept={`image/*,${VIDEO_ACCEPT}`} multiple disabled={reading} onChange={async (e) => { const el = e.currentTarget; await add(el.files); el.value = ""; }} />
            </label>
          )}
        </div>
        <small>여러 개를 한 번에 골라도 돼요. 동영상은 한 개에 2GB까지예요. MKV·AVI 같은 형식은 1GB까지 받고, 올린 뒤 MP4로 바꿔요.</small>
      </fieldset>

      <label>캡션 <em>선택</em>
        <textarea rows={5} maxLength={1000} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="그 순간에 대해 하고 싶은 말" />
        <small>{caption.length}/1000</small>
      </label>

      {busy && media.some((m) => m.video && typeof m.value !== "string") && <p className="sub" role="status">큰 동영상은 시간이 걸려요. 끝날 때까지 이 화면을 그대로 두세요.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn big" disabled={busy || reading}>
        {busy ? (progress < 100 ? `올리는 중… ${progress}%` : "저장하는 중…") : initial ? "고친 내용 저장" : "공연 기록 올리기"}
      </button>
    </form>
  );
}

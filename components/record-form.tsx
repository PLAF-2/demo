"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MAX_MEDIA, MAX_VIDEO, coverOf, isVideo } from "@/lib/media";

type Media = { key: string; thumb: string; video: boolean; value: string | Blob; poster?: Blob; name?: string };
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

/** 동영상에서 대표 그림 한 장을 뽑는다. 브라우저가 못 여는 영상이면 어두운 그림으로 대신한다. */
async function still(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
  const c = document.createElement("canvas");
  try {
    await new Promise<void>((ok, no) => { v.onloadedmetadata = () => ok(); v.onerror = () => no(new Error("video")); setTimeout(() => no(new Error("timeout")), 8000); });
    await new Promise<void>((ok, no) => { v.onseeked = () => ok(); v.onerror = () => no(new Error("seek")); v.currentTime = Math.min(1, (v.duration || 2) / 3); setTimeout(() => no(new Error("timeout")), 8000); });
    const k = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.round(v.videoWidth * k) || 1280; c.height = Math.round(v.videoHeight * k) || 720;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
  } catch {
    c.width = 1280; c.height = 720;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 1280, 720);
    grad.addColorStop(0, "#2A1F63"); grad.addColorStop(1, "#0F0C26");
    g.fillStyle = grad; g.fillRect(0, 0, 1280, 720);
  } finally { URL.revokeObjectURL(url); }
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.85));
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

  async function add(files: FileList | null) {
    const list = [...(files ?? [])].slice(0, MAX_MEDIA - media.length);
    setReading(true);
    setError("");
    const out: Media[] = [];
    for (const f of list) {
      try {
        if (f.type.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(f.name)) {
          if (f.size > MAX_VIDEO) { setError(`${f.name}은(는) 너무 커요. 동영상은 300MB까지 올릴 수 있어요.`); continue; }
          const poster = await still(f);
          out.push({ key: `n${key.current++}`, thumb: URL.createObjectURL(poster), video: true, value: f, poster, name: f.name });
        } else {
          const blob = await shrink(f);
          out.push({ key: `n${key.current++}`, thumb: URL.createObjectURL(blob), video: false, value: blob });
        }
      } catch {
        setError(`${f.name}은(는) 열 수 없는 파일이에요. 사진은 JPG·PNG, 동영상은 MP4·MOV로 올려 주세요.`);
      }
    }
    setReading(false);
    setMedia((x) => [...x, ...out].slice(0, MAX_MEDIA));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!media.length) return setError("사진이나 동영상을 하나 이상 올려 주세요.");
    setBusy(true);
    setError("");
    setProgress(0);
    const f = new FormData();
    if (initial) f.set("record", initial.id);
    f.set("show", show);
    f.set("caption", caption);
    for (const m of media) {
      if (typeof m.value === "string") f.append("media", m.value);
      else if (m.video) { f.append("media", m.value, m.name ?? "video.mp4"); f.append("poster", m.poster!, "poster.jpg"); }
      else f.append("media", m.value, "photo.jpg");
    }
    // 동영상은 커서 올라가는 정도를 보여 준다
    const x = new XMLHttpRequest();
    x.open("POST", "/api/records");
    x.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
    x.onload = () => {
      let data: { id?: string; error?: string } = {};
      try { data = JSON.parse(x.responseText); } catch { /* 아래에서 처리 */ }
      if (x.status >= 200 && x.status < 300 && data.id) {
        router.push(`/records/${data.id}${initial ? "" : "?new=1"}`);
        router.refresh();
      } else { setBusy(false); setError(data.error ?? "저장하지 못했어요. 다시 눌러 주세요."); }
    };
    x.onerror = () => { setBusy(false); setError("저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요."); };
    x.send(f);
  }

  return (
    <form onSubmit={submit} className="form wide">
      <fieldset>
        <legend>사진·동영상 <em>{media.length}/{MAX_MEDIA}</em></legend>
        <div className="photos">
          {media.map((m, i) => (
            <div key={m.key} className={`photo${m.video ? " is-video" : ""}`}>
              <img src={m.thumb} alt={`${m.video ? "동영상" : "사진"} ${i + 1}`} />
              {i === 0 && <span className="tag">대표</span>}
              {i > 0 && <button type="button" className="photo-first" onClick={() => setMedia((x) => [m, ...x.filter((y) => y !== m)])}>맨 앞으로</button>}
              <button type="button" className="photo-x" aria-label={`${i + 1}번째 빼기`} onClick={() => setMedia((x) => x.filter((y) => y !== m))}>×</button>
            </div>
          ))}
          {media.length < MAX_MEDIA && (
            <label className="drop">{reading ? "읽는 중…" : <>사진·동영상<br />고르기</>}
              <input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple disabled={reading} onChange={async (e) => { const el = e.currentTarget; await add(el.files); el.value = ""; }} />
            </label>
          )}
        </div>
        <small>여러 개를 한 번에 골라도 돼요. 동영상은 한 개에 300MB까지예요.</small>
      </fieldset>

      <label>캡션 <em>선택</em>
        <textarea rows={5} maxLength={1000} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="그 순간에 대해 하고 싶은 말" />
        <small>{caption.length}/1000</small>
      </label>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn big" disabled={busy || reading}>
        {busy ? (progress < 100 ? `올리는 중… ${progress}%` : "저장하는 중…") : initial ? "고친 내용 저장" : "공연 기록 올리기"}
      </button>
    </form>
  );
}

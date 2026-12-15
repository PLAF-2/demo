// 동영상 올리기: 자리 만들기 → 조각 보내기(브라우저) → 확인 → 기록에 붙이기(필요하면 MP4로 바꾸기)
import { spawn } from "node:child_process";
import { copyFile, open, rename, stat, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { abortParts, finishParts, hasBucket, headOf, putFile, removeObject, sizeOf, startParts, urlOf } from "./bucket.ts";
import { UPLOAD_DIR, all, get, newId, now, run } from "./db.ts";
import { videoKind } from "./media.ts";

const PART = 16 * 1024 * 1024;
/** 모두 합쳐 이만큼까지만 받는다. 무료 체험의 버킷 한도(50GB)를 넘지 않게 */
const TOTAL = 40 * 1024 ** 3;
export type VideoRow = { name: string; user_id: string; source: string; size: number; upload_id: string | null; status: "uploading" | "uploaded" | "converting" | "ready" | "failed"; created_at: string };
const local = (f: string) => path.join(UPLOAD_DIR, f);
const row = (name: string) => get<VideoRow>("SELECT * FROM videos WHERE name = ?", name);
export const myVideo = (name: string, userId: string) => { const v = row(name); return v?.user_id === userId ? v : undefined; };

export async function startVideo(userId: string, fileName: string, type: string, size: number) {
  const kind = videoKind(fileName, type);
  if (!kind) throw new Error("type");
  if (!(size > 0) || size > kind.max) throw new Error("size");
  await sweep();
  const used = get<{ n: number }>("SELECT coalesce(sum(size), 0) n FROM videos")!.n;
  if (used + size > TOTAL) throw new Error("full");
  const id = newId(), source = `${id}.${kind.ext}`, name = kind.convert ? `${id}.mp4` : source;
  const parts = Math.ceil(size / PART);
  let uploadId: string | null = null, urls: string[];
  if (hasBucket) ({ uploadId, urls } = await startParts(source, parts));
  else {
    await writeFile(local(`${source}.part`), "");
    urls = Array.from({ length: parts }, (_, i) => `/api/videos/${name}?part=${i}`);
  }
  run("INSERT INTO videos VALUES (?, ?, ?, ?, ?, 'uploading', ?)", name, userId, source, size, uploadId, now());
  return { name, part: PART, urls };
}

/** 버킷 없이 로컬에서 쓸 때만: 조각을 제자리에 쓴다 */
export async function writePart(v: VideoRow, part: number, body: ReadableStream<Uint8Array>) {
  if (hasBucket || v.status !== "uploading" || !Number.isInteger(part) || part < 0 || part * PART >= v.size) throw new Error("part");
  const h = await open(local(`${v.source}.part`), "r+");
  try {
    let at = part * PART;
    const end = Math.min(at + PART, v.size);
    for await (const b of body as unknown as AsyncIterable<Uint8Array>) {
      if (at + b.length > end) throw new Error("part");
      await h.write(b, 0, b.length, at);
      at += b.length;
    }
  } finally { await h.close(); }
}

const BOXES = ["ftyp", "moov", "wide", "mdat", "free", "skip"];
const looksRight = (ext: string, b: Buffer) => b.length >= 12
  && (ext === "mp4" || ext === "mov" ? BOXES.includes(b.subarray(4, 8).toString("latin1")) : ext === "webm" ? b.readUInt32BE(0) === 0x1a45dfa3 : true);

/** 다 올라왔는지 크기와 앞부분을 확인한다 */
export async function finishVideo(v: VideoRow) {
  if (v.status === "uploaded") return;
  if (v.status !== "uploading") throw new Error("state");
  let size: number, head: Buffer;
  if (hasBucket) {
    if ((size = await sizeOf(v.source)) < 0) { await finishParts(v.source, v.upload_id!); size = await sizeOf(v.source); }
    if (size < 0) throw new Error("head");
    head = await headOf(v.source);
  } else {
    await rename(local(`${v.source}.part`), local(v.source)).catch(() => {});
    size = (await stat(local(v.source))).size;
    const h = await open(local(v.source));
    head = Buffer.alloc(16);
    await h.read(head, 0, 16, 0);
    await h.close();
  }
  if (size !== v.size || !looksRight(v.source.split(".").pop()!, head)) { await dropVideo(v.name); throw new Error("type"); }
  run("UPDATE videos SET status = 'uploaded' WHERE name = ?", v.name);
}

const BLANK = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#2A1F63"/><stop offset="1" stop-color="#0F0C26"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g)"/></svg>`;
/** 대표 그림 만들기. 브라우저가 뽑지 못했으면 서버에서 뽑고, 그것도 안 되면 어두운 그림으로 대신한다. */
export async function makeCover(v: VideoRow, poster: Blob | null) {
  let img: Buffer | null = poster ? Buffer.from(await poster.arrayBuffer()) : null;
  for (const at of ["1", "0"]) {
    if (img) break;
    try {
      const { out } = await ffmpeg(["-ss", at, ...(await input(v.source)), "-frames:v", "1", "-vf", "scale='min(1600,iw)':-2", "-f", "image2pipe", "-c:v", "mjpeg", "pipe:1"], 60_000);
      if (out.length) img = out;
    } catch (e) { console.error("대표 그림 실패", v.name, e); }
  }
  const jpg = await sharp(img ?? Buffer.from(BLANK)).resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  await writeFile(local(v.name.replace(/\.\w+$/, ".jpg")), jpg);
}

/** 기록에 붙인 뒤 부른다 */
export function attachVideo(v: VideoRow) {
  const convert = v.source !== v.name;
  run("UPDATE videos SET status = ? WHERE name = ?", convert ? "converting" : "ready", v.name);
  if (convert) void work();
}
export function videoState(name: string): "ready" | "converting" | "failed" {
  const s = row(name)?.status;
  if (s === "converting") void work(); // 서버가 다시 켜졌으면 이어서 한다
  return s === "converting" || s === "failed" ? s : "ready";
}

export async function dropVideo(name: string) {
  const v = row(name);
  const files = new Set([name, v?.source ?? name]);
  if (hasBucket) {
    if (v?.status === "uploading" && v.upload_id) await abortParts(v.source, v.upload_id).catch(() => {});
    for (const f of files) await removeObject(f).catch((e) => console.error("버킷에서 지우지 못함", f, e));
  }
  for (const f of [...files, `${v?.source ?? name}.part`]) await unlink(local(f)).catch(() => {});
  run("DELETE FROM videos WHERE name = ?", name);
}
/** 올리다 만 채 하루가 지난 것 정리 */
async function sweep() {
  const old = all<{ name: string }>("SELECT name FROM videos WHERE status IN ('uploading', 'uploaded') AND created_at < ?", new Date(Date.now() - 86400_000).toISOString());
  for (const v of old) await dropVideo(v.name);
}

// ── ffmpeg ──
const FORMATS = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,asf,mpeg,mpegts,flv,ogg";
// 올라온 파일이 다른 주소나 서버 안의 파일을 읽게 만들지 못하도록 형식과 통로를 제한한다
async function input(f: string) {
  const src = hasBucket ? await urlOf(f) : local(f);
  return ["-protocol_whitelist", !hasBucket ? "file" : src.startsWith("https:") ? "https,tls,tcp" : "http,tcp", "-format_whitelist", FORMATS, "-i", src];
}
function ffmpeg(args: string[], timeout: number) {
  return new Promise<{ out: Buffer; err: string }>((ok, no) => {
    const p = spawn(process.env.FFMPEG ?? "ffmpeg", ["-hide_banner", "-nostdin", "-y", ...args], { stdio: ["ignore", "pipe", "pipe"], timeout, windowsHide: true });
    const out: Buffer[] = [];
    let err = "";
    p.stdout.on("data", (b) => out.push(b));
    p.stderr.on("data", (b) => { err = (err + b).slice(-20_000); });
    p.on("error", no);
    // 오류 글에 버킷의 임시 주소가 남지 않게 지운다
    p.on("close", (code) => (code === 0 ? ok({ out: Buffer.concat(out), err }) : no(new Error(`ffmpeg ${code}: ${err.replace(/https?:\S+/g, "(주소)").slice(-600)}`))));
  });
}

const g = globalThis as unknown as { __converting?: boolean };
const FIT = "scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease,scale='trunc(iw/2)*2':'trunc(ih/2)*2'";
/** 기다리는 동영상을 한 번에 하나씩 MP4로 바꾼다 */
async function work() {
  if (g.__converting) return;
  g.__converting = true;
  try {
    for (let v; (v = get<VideoRow>("SELECT * FROM videos WHERE status = 'converting' ORDER BY created_at LIMIT 1"));) {
      const tmp = path.join(tmpdir(), v.name);
      try {
        const { err } = await ffmpeg([...(await input(v.source)), "-map", "0:v:0", "-frames:v", "1", "-f", "null", "-"], 60_000);
        // 이미 H.264면 화질 그대로 담는 그릇만 바꾼다
        const video = /Video: h264[^\n]*yuv420p[,(]/.test(err) ? ["-c:v", "copy"]
          : ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-threads", "1", "-vf", FIT];
        await ffmpeg([...(await input(v.source)), "-map", "0:v:0", "-map", "0:a:0?", ...video, "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-f", "mp4", tmp], 3 * 3600_000);
        const { size } = await stat(tmp);
        if (!row(v.name)) continue; // 바꾸는 사이에 기록이 지워졌다
        if (hasBucket) {
          await putFile(v.name, tmp);
          if ((await sizeOf(v.name)) !== size) throw new Error("저장 확인 실패");
          if (!row(v.name)) { await removeObject(v.name); continue; }
          await removeObject(v.source).catch(() => {});
        } else {
          await copyFile(tmp, local(v.name));
          await unlink(local(v.source)).catch(() => {});
        }
        run("UPDATE videos SET status = 'ready', source = name, size = ? WHERE name = ?", size, v.name);
      } catch (e) {
        console.error("동영상 변환 실패", v.name, e);
        run("UPDATE videos SET status = 'failed' WHERE name = ?", v.name);
      } finally { await unlink(tmp).catch(() => {}); }
    }
  } finally { g.__converting = false; }
}

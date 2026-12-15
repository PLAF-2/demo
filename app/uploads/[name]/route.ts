import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { TYPES, hasBucket, urlOf } from "@/lib/bucket";
import { UPLOAD_DIR } from "@/lib/db";
import { isVideo } from "@/lib/media";


/** 올린 파일 보내기. 동영상은 앞뒤로 넘겨 볼 수 있게 부분 요청(Range)을 받는다. */
export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const m = /^\w+\.(jpg|webp|mp4|webm|mov)$/.exec(name);
  if (!m) return new Response(null, { status: 404 });
  const file = path.join(UPLOAD_DIR, name);
  const size = await stat(file).then((s) => s.size).catch(() => -1);
  // 동영상은 버킷에 있다. 잠깐 쓸 수 있는 주소로 보내서 서버를 거치지 않고 재생한다.
  if (size < 0 && hasBucket && isVideo(name)) return new Response(null, { status: 302, headers: { Location: await urlOf(name), "Cache-Control": "private, max-age=3600" } });
  if (size < 0) return new Response(null, { status: 404 });
  const headers: Record<string, string> = { "Content-Type": TYPES[m[1]], "Cache-Control": "public, max-age=31536000, immutable", "Accept-Ranges": "bytes" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : size - 1;
    start = Math.max(0, start); end = Math.min(size - 1, end);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(body, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers: { ...headers, "Content-Length": String(size) } });
}

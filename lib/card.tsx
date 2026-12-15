import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { UPLOAD_DIR } from "./db.ts";
import { artSvg, type Ink } from "./ink.ts";
import type { Logo } from "./logos.ts";
import type { Rec } from "./queries.ts";
import { coverOf } from "./media.ts";
import type { Pos } from "./ticket.ts";
import { SITE_HOST, SITE_NAME } from "./site.ts";

const nm = path.join(process.cwd(), "node_modules");
let fontCache: Promise<{ name: string; data: Buffer; weight: 400 | 600 | 700 | 800; style: "normal" | "italic" }[]> | undefined;
export const fonts = () =>
  (fontCache ??= Promise.all(
    ([
      ["Body", "pretendard/dist/public/static/Pretendard-SemiBold.otf", 600],
      ["Body", "pretendard/dist/public/static/Pretendard-ExtraBold.otf", 800],
      ["Serif", "@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff", 400, "normal"],
      ["Serif", "@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff", 400, "italic"],
      ["SerifKR", "@fontsource/gowun-batang/files/gowun-batang-korean-700-normal.woff", 700, "normal"],
      ["SerifKR", "@fontsource/gowun-batang/files/gowun-batang-latin-700-normal.woff", 700, "normal"],
    ] as const).map(async ([name, file, weight, style = "normal"]) => ({ name, weight, style, data: await readFile(path.join(nm, file)) })),
  ));

export const DISPLAY = "Serif, SerifKR, Body";
export const INK = "#1B1535";
/** 이미지 카드의 밤하늘 바탕 */
export const NIGHT = "#130F2C";
export const SKY = `radial-gradient(circle at 12% 8%, rgba(150,120,255,0.55), rgba(150,120,255,0) 42%), radial-gradient(circle at 92% 20%, rgba(255,160,220,0.38), rgba(255,160,220,0) 40%), radial-gradient(circle at 60% 105%, rgba(110,200,255,0.45), rgba(110,200,255,0) 48%)`;
export const clean = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();
export const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** 폭에 맞춰 글자 크기를 정한다. */
const widthOf = (s: string) => [...s].reduce((w, c) => w + (/[가-힣]/.test(c) ? 1 : c === " " ? 0.32 : /[A-Z0-9]/.test(c) ? 0.74 : 0.64), 0);
export const fit = (s: string, width: number, max: number, min = 24) => Math.max(min, Math.min(max, Math.floor(width / Math.max(widthOf(s), 1))));

const fileOf = (src: string) =>
  src.startsWith("/uploads/") ? path.join(UPLOAD_DIR, path.basename(src)) : path.join(process.cwd(), "public", decodeURIComponent(src));

/** 공연 사진(없으면 생성 그림). duo면 어두운 곳은 밴드의 깊은 색, 밝은 곳은 파스텔로 바꾼다. */
export async function picture(r: Pick<Rec, "photos" | "band"> & { show_id: string | null }, ink: Ink, w: number, h: number, duo = false, pos?: Pos) {
  const src = r.photos[0] ? await readFile(path.join(UPLOAD_DIR, coverOf(r.photos[0]))).catch(() => null) : null;
  let img = src && pos ? await crop(src, w, h, pos) : sharp(src ?? Buffer.from(artSvg(r.band + r.show_id, ink, w, h))).resize(w, h, { fit: "cover" });
  if (duo) {
    const { data, info } = await img.greyscale().normalise().raw().toBuffer({ resolveWithObject: true });
    const [a, b] = [ink.a, ink.b].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    const out = Buffer.alloc(w * h * 3);
    for (let i = 0; i < w * h; i++) {
      const t = data[i * info.channels] / 255;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = a[c] + (b[c] - a[c]) * t;
    }
    img = sharp(out, { raw: { width: w, height: h, channels: 3 } });
  }
  return `data:image/jpeg;base64,${(await img.jpeg({ quality: 84 }).toBuffer()).toString("base64")}`;
}

/**
 * 화면의 object-fit: cover + object-position(x%, y%) + scale(z)(기준점도 x%, y%)과 같은 부분을 잘라 w×h로 만든다.
 * 칸 좌표 q가 원본 좌표 ((origin + (q - origin) / z) - offset) / s 에 해당한다.
 */
async function crop(buf: Buffer, w: number, h: number, p: Pos) {
  const { width: W = w, height: H = h } = await sharp(buf).metadata();
  const s = Math.max(w / W, h / H);
  const axis = (box: number, size: number, at: number) => {
    const offset = (box - size * s) * at / 100;
    const origin = box * at / 100;
    const start = (origin - origin / p.z - offset) / s;
    const len = box / p.z / s;
    const a = Math.max(0, Math.min(size - 1, Math.round(start)));
    return [a, Math.max(1, Math.min(size - a, Math.round(len)))];
  };
  const [left, width] = axis(w, W, p.x), [top, height] = axis(h, H, p.y);
  return sharp(buf).extract({ left, top, width, height }).resize(w, h, { fit: "fill" });
}

/** 밴드 로고를 정사각형 칸에 맞춘다. 남는 자리는 로고 바탕색. */
export async function logoPicture(logo: Logo, size: number) {
  const buf = await readFile(fileOf(logo.src)).catch(() => null);
  if (!buf) return null;
  const png = await sharp(buf).resize(size, size, { fit: "contain", background: logo.bg }).flatten({ background: logo.bg }).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

export const Sign = ({ color }: { color: string }) => (
  <div style={{ display: "flex", alignItems: "baseline", gap: 12, color }}>
    <span style={{ fontFamily: DISPLAY, fontSize: 30, fontWeight: 700 }}>{SITE_NAME}</span>
    {SITE_HOST ? <span style={{ fontSize: 22 }}>{SITE_HOST}</span> : null}
  </div>
);


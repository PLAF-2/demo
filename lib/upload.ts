import { unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { UPLOAD_DIR, newId } from "./db.ts";
import { coverOf, isVideo } from "./media.ts";
import { dropVideo } from "./video.ts";

export const MAX_UPLOAD = 12 * 1024 * 1024;
/** 파일 칸이 비어 있으면 null. 브라우저는 아무것도 안 고른 파일 칸도 빈 파일로 보낸다. */
export const picked = (v: FormDataEntryValue | null) => (v && typeof v !== "string" && v.size > 0 ? v : null);

/** 공연 사진. 다시 인코딩해서 저장하므로 위치 정보 같은 사진 속 개인정보가 함께 지워진다. */
export async function savePhoto(file: Blob) {
  if (file.size > MAX_UPLOAD) throw new Error("size");
  const buf = await sharp(Buffer.from(await file.arrayBuffer())).rotate()
    .resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  const name = `${newId()}.jpg`;
  await writeFile(path.join(UPLOAD_DIR, name), buf);
  return name;
}

/** 밴드 로고. 투명한 부분을 살려 webp로 저장하고, 넓은 칸에 놓을 때 쓸 바탕색을 모서리에서 읽는다. */
export async function saveLogo(file: Blob) {
  if (file.size > MAX_UPLOAD) throw new Error("size");
  const buf = await sharp(Buffer.from(await file.arrayBuffer())).rotate()
    .resize(800, 800, { fit: "inside", withoutEnlargement: true }).webp({ quality: 90 }).toBuffer();
  const { data, info } = await sharp(buf).ensureAlpha().extract({ left: 1, top: 1, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
  const opaque = info.channels === 4 ? data[3] > 200 : true;
  const bg = opaque ? `#${[...data.subarray(0, 3)].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase()}` : "#FFFFFF";
  const name = `${newId()}.webp`;
  await writeFile(path.join(UPLOAD_DIR, name), buf);
  return { logo: `/uploads/${name}`, logo_bg: bg };
}

/** 올린 파일 지우기. 동영상이면 대표 그림도 함께 */
export async function removeMedia(names: (string | null)[]) {
  for (const n of names) if (n) {
    if (isVideo(n)) await dropVideo(n);
    await unlink(path.join(UPLOAD_DIR, coverOf(n))).catch(() => {});
  }
}

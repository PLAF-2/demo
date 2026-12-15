// 서버를 켤 때: 버킷에 사이트 주소를 허용하고, 디스크에 남은 동영상이 있으면 버킷으로 옮긴다.
// 디스크가 꽉 차면 DB도 못 쓰므로 DB를 열기 전에 실행한다. 버킷에서 크기를 확인한 뒤에만 디스크에서 지운다.
import { existsSync, readdirSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";
import { allowOrigin, hasBucket, putFile, sizeOf } from "../lib/bucket.ts";

const dir = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
if (hasBucket) {
  if (process.env.SITE_URL) await allowOrigin(new URL(process.env.SITE_URL).origin).catch((e) => console.error("버킷 주소 허용 실패", e));
  const up = path.join(dir, "uploads");
  const files = existsSync(up) ? readdirSync(up).filter((f) => /\.(mp4|webm|mov)$/.test(f) && statSync(path.join(up, f)).size > 0) : [];
  try {
    const stamp = Date.now();
    if (files.length) for (const f of ["app.db", "app.db-wal"]) if (existsSync(path.join(dir, f))) await putFile(`backup-${stamp}/${f}`, path.join(dir, f));
    for (const f of files) {
      const file = path.join(up, f), size = statSync(file).size;
      await putFile(f, file);
      if ((await sizeOf(f)) !== size) throw new Error(`${f} 크기가 달라요`);
      unlinkSync(file);
      console.log("버킷으로 옮김:", f, size);
    }
  } catch (e) { console.error("동영상 옮기기 실패. 남은 것은 디스크에 그대로 뒀어요.", e); }
}

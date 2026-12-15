// 처음 상태: 기본 밴드 폴더 6개. 공연과 기록은 비어 있다.
//   npm run seed   비어 있을 때만 채운다
//   npm run reset  지금 데이터와 사진을 data/backup-*/ 로 옮긴 뒤 처음 상태로 되돌린다
import path from "node:path";
import { mkdirSync, readdirSync, renameSync } from "node:fs";
import { DATA_DIR, UPLOAD_DIR, db, get, newId, now, run, tx } from "../lib/db.ts";
import { slugify } from "../lib/text.ts";
import { defaultLogo } from "../lib/logos.ts";

// 잉크 번호(lib/ink.ts)는 로고 색에 가깝게 골랐다. 로고는 lib/logos.ts
const BANDS: [name: string, aliases: string[], ink: number][] = [
  ["Redoor", ["리도어"], 0],
  ["이승윤", ["Lee Seung Yoon"], 5],
  ["FuturePeerClub", ["퓨처피어클럽"], 6],
  ["포져군단", ["POSER"], 3],
  ["캔트비블루", ["can't be blue"], 4],
  ["김승주", ["Kim Seungju"], 1],
];
// 발표 때 "다른 팬" 역할로 들어가 볼 시연용 계정. 로그인 화면에는 DEMO_LOGIN=1일 때만 보인다.
const DEMO_USERS = ["시연 계정 1", "시연 계정 2", "시연 계정 3"];

const reset = process.argv.includes("--reset");
if (get("SELECT 1 x FROM users") && !reset) {
  console.log("이미 데이터가 있어서 그대로 뒀어요. 처음 상태로 되돌리려면 npm run reset");
  process.exit(0);
}
if (reset) {
  const dir = path.join(DATA_DIR, `backup-${Date.now()}`);
  mkdirSync(path.join(dir, "uploads"), { recursive: true });
  db().exec(`VACUUM INTO '${path.join(dir, "app.db").replaceAll("'", "''")}'`);
  for (const f of readdirSync(UPLOAD_DIR)) renameSync(path.join(UPLOAD_DIR, f), path.join(dir, "uploads", f));
  console.log("백업:", dir);
}
tx(() => {
  if (reset) for (const t of ["metrics", "reports", "attendances", "comments", "reactions", "records", "videos", "tickets", "shows", "events", "bands", "sessions", "users"]) run(`DELETE FROM ${t}`);
  run("INSERT INTO users VALUES ('system', 'system@example.invalid', NULL, '기본 목록', 1, ?)", now());
  DEMO_USERS.forEach((name, i) => run("INSERT INTO users VALUES (?, ?, NULL, ?, 1, ?)", newId(), `demo${i + 1}@example.invalid`, name, new Date(Date.now() + i).toISOString()));
  BANDS.forEach(([name, aliases, ink], i) => {
    const logo = defaultLogo(slugify(name));
    run("INSERT INTO bands (id, name, aliases, slug, ink, is_example, created_by, created_at, logo, logo_bg) VALUES (?, ?, ?, ?, ?, 1, 'system', ?, ?, ?)",
      newId(), name, JSON.stringify(aliases), slugify(name), ink, new Date(Date.now() - i * 1000).toISOString(), logo?.logo ?? null, logo?.logo_bg ?? null);
  });
});
console.log(`기본 밴드 폴더: ${BANDS.map((b) => b[0]).join(", ")}`);

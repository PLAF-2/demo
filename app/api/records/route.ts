import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { get, newId, now, run, tx } from "@/lib/db";
import { MAX_MEDIA } from "@/lib/media";
import { removeMedia, savePhoto, saveVideo } from "@/lib/upload";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** 공연 기록 올리기와 고치기. 사진·동영상(놓인 순서대로)과 캡션을 받는다. */
export async function POST(req: Request) {
  const me = await getUser();
  if (!me) return fail("로그인이 풀렸어요. 다시 로그인해 주세요.", 401);
  let f: FormData;
  try { f = await req.formData(); } catch { return fail("파일을 받지 못했어요. 연결을 확인하고 다시 올려 주세요."); }
  const editId = String(f.get("record") ?? "");
  const old = editId ? get<{ show_id: string; photos: string }>("SELECT show_id, photos FROM records WHERE id = ? AND user_id = ?", editId, me.id) : undefined;
  if (editId && !old) return fail("고칠 기록을 찾을 수 없어요.", 404);
  const showId = old?.show_id ?? String(f.get("show") ?? "");
  if (!get("SELECT 1 x FROM shows WHERE id = ?", showId)) return fail("공연을 찾을 수 없어요.", 404);
  const caption = String(f.get("caption") ?? "").trim().slice(0, 1000);

  // 문자열은 이미 올라간 파일, 파일은 새로 올린 것. 새 동영상마다 화면에서 뽑은 대표 그림이 poster로 같은 순서로 온다.
  const oldMedia: string[] = old ? JSON.parse(old.photos) : [];
  const posters = f.getAll("poster").filter((p): p is File => typeof p !== "string");
  const added: string[] = [];
  const media: string[] = [];
  try {
    for (const m of f.getAll("media").slice(0, MAX_MEDIA)) {
      if (typeof m === "string") { if (oldMedia.includes(m)) media.push(m); continue; }
      const name = m.type.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(m.name)
        ? await saveVideo(m, posters.shift() ?? (() => { throw new Error("poster"); })())
        : await savePhoto(m);
      added.push(name);
      media.push(name);
    }
  } catch (e) {
    await removeMedia(added);
    return fail(e instanceof Error && e.message === "size" ? "파일이 너무 커요. 사진은 12MB, 동영상은 300MB까지 올릴 수 있어요." : "읽지 못한 파일이 있어요. 사진은 JPG·PNG, 동영상은 MP4·MOV·WEBM으로 올려 주세요.");
  }
  if (!media.length) return fail("사진이나 동영상을 하나 이상 올려 주세요.");

  const id = editId || newId();
  tx(() => {
    if (old) run("UPDATE records SET photos = ?, review = ? WHERE id = ?", JSON.stringify(media), caption, id);
    else {
      run("INSERT INTO records (id, show_id, user_id, photos, review, card_style, created_at) VALUES (?, ?, ?, ?, ?, 'poster', ?)", id, showId, me.id, JSON.stringify(media), caption, now());
      run("INSERT OR IGNORE INTO attendances VALUES (?, ?)", me.id, showId);
    }
  });
  if (old) await removeMedia(oldMedia.filter((p) => !media.includes(p)));
  revalidatePath("/", "layout");
  return Response.json({ id });
}

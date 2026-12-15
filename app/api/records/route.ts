import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { get, newId, now, run, tx } from "@/lib/db";
import { MAX_MEDIA } from "@/lib/media";
import { picked, removeMedia, savePhoto } from "@/lib/upload";
import { type VideoRow, attachVideo, makeCover, myVideo } from "@/lib/video";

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

  // 문자열은 이미 기록에 있던 파일이거나 방금 /api/videos로 올린 내 동영상, 파일은 새 사진이다.
  // 브라우저가 대표 그림을 뽑은 동영상은 poster:<이름>으로 그림이 함께 온다.
  const oldMedia: string[] = old ? JSON.parse(old.photos) : [];
  const added: string[] = [];
  const videos: VideoRow[] = [];
  const media: string[] = [];
  try {
    for (const m of f.getAll("media").slice(0, MAX_MEDIA)) {
      if (typeof m !== "string") { const name = await savePhoto(m); added.push(name); media.push(name); continue; }
      if (media.includes(m)) continue;
      if (oldMedia.includes(m)) { media.push(m); continue; }
      const v = myVideo(m, me.id);
      if (v?.status !== "uploaded") throw new Error("video");
      await makeCover(v, picked(f.get(`poster:${m}`)));
      videos.push(v);
      media.push(m);
    }
  } catch (e) {
    await removeMedia(added);
    const why = e instanceof Error ? e.message : "";
    if ((e as NodeJS.ErrnoException)?.code === "ENOSPC") { console.error("저장 공간 부족", e); return fail("사이트의 저장 공간이 다 차서 올리지 못했어요.", 507); }
    return fail(why === "size" ? "사진이 너무 커요. 사진은 12MB까지 올릴 수 있어요." : why === "video" ? "동영상이 다 올라오지 않았어요. 동영상을 빼고 다시 골라 주세요." : "읽지 못한 사진이 있어요. JPG·PNG로 올려 주세요.");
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
  videos.forEach(attachVideo);
  if (old) await removeMedia(oldMedia.filter((p) => !media.includes(p)));
  revalidatePath("/", "layout");
  return Response.json({ id });
}

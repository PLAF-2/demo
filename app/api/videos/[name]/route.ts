import { getUser } from "@/lib/auth";
import { finishVideo, myVideo, writePart } from "@/lib/video";

type C = { params: Promise<{ name: string }> };
const mine = async (c: C) => { const me = await getUser(); return me && myVideo((await c.params).name, me.id); };

/** 조각 받기. 버킷이 없는 로컬에서만 쓴다. */
export async function PUT(req: Request, c: C) {
  const v = await mine(c);
  if (!v || !req.body) return new Response(null, { status: 404 });
  try { await writePart(v, Number(new URL(req.url).searchParams.get("part")), req.body); return new Response(null); }
  catch { return new Response(null, { status: 400 }); }
}
/** 다 보냈다고 알리기 */
export async function POST(_: Request, c: C) {
  const v = await mine(c);
  if (!v) return Response.json({ error: "올리던 동영상을 찾을 수 없어요. 다시 골라 주세요." }, { status: 404 });
  try { await finishVideo(v); return Response.json({ name: v.name }); }
  catch (e) {
    const bad = (e as Error).message === "type";
    if (!bad) console.error("동영상 확인 실패", v.name, e);
    return Response.json({ error: bad ? "동영상 파일을 읽지 못했어요. 다른 파일로 올려 주세요." : "동영상을 마무리하지 못했어요. 다시 눌러 주세요." }, { status: bad ? 400 : 500 });
  }
}

import { getUser } from "@/lib/auth";
import { startVideo } from "@/lib/video";

const SAY: Record<string, string> = {
  type: "아직 지원하지 않는 동영상 형식이에요. MP4나 MOV로 올려 주세요.",
  size: "파일이 너무 커요. 동영상은 2GB(MKV·AVI 같은 형식은 1GB)까지 올릴 수 있어요.",
  full: "사이트의 동영상 저장 공간이 다 찼어요.",
};
/** 동영상 올릴 자리 만들기 */
export async function POST(req: Request) {
  const me = await getUser();
  if (!me) return Response.json({ error: "로그인이 풀렸어요. 다시 로그인해 주세요." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  try { return Response.json(await startVideo(me.id, String(b.name ?? ""), String(b.type ?? ""), Number(b.size))); }
  catch (e) {
    const say = SAY[(e as Error).message];
    if (!say) console.error("동영상 시작 실패", e);
    return Response.json({ error: say ?? "동영상을 올릴 준비를 하지 못했어요. 잠시 뒤 다시 눌러 주세요." }, { status: say ? 400 : 500 });
  }
}

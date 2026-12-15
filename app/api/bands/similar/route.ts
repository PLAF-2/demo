import { similarList } from "@/lib/queries";

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  return Response.json(similarList((q.get("name") ?? "").slice(0, 40), (q.get("aliases") ?? "").slice(0, 120)));
}

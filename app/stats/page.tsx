import type { Metadata } from "next";
import { stats } from "@/lib/queries";

export const metadata: Metadata = { title: "숫자로 보기" };
export const dynamic = "force-dynamic";
export default function Stats() {
  const s = stats();
  const rows: [string, { real: number; example?: number }][] = [
    ["기록", s.records], ["밴드", s.bands], ["함께한 사람", s.users], ["기록이 3개 이상 모인 공연", s.together],
    ["공유 버튼을 누른 횟수", { real: s.shares }], ["카드를 저장한 횟수", { real: s.saves }], ["공유 링크로 들어온 횟수", { real: s.visits }],
  ];
  return (
    <div className="page narrow">
      <h1>숫자로 보기</h1>
      <p className="sub">기본으로 들어 있는 밴드와 시연용 계정은 따로 셌어요.</p>
      <table className="stats">
        <thead><tr><th>항목</th><th>실제</th><th>기본</th></tr></thead>
        <tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v.real}</td><td>{v.example ?? ""}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

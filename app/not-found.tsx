import Link from "next/link";
import { Empty } from "@/components/ui";
export default function NotFound() {
  return <div className="page narrow"><Empty title="찾는 페이지가 없어요"><p>지워졌거나 주소가 바뀌었을 수 있어요.</p><Link className="btn" href="/bands">밴드 찾기</Link></Empty></div>;
}

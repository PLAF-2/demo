import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "pretendard/dist/web/variable/pretendardvariable.css";
import "@fontsource/gowun-batang/400.css";
import "@fontsource/gowun-batang/700.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";
import { logout } from "@/lib/actions";
import { getUser } from "@/lib/auth";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: "공연 사진 한 장을 티켓으로 만들고, 밴드별로 공연 기록을 함께 모아요.",
};
export const viewport: Viewport = { themeColor: "#0F0C26" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await getUser();
  return (
    <html lang="ko">
      <body>
        <header className="top">
          <Link href="/" className="logo">{SITE_NAME}</Link>
          <nav>
            <Link href="/bands">밴드 찾기</Link>
            {me ? <>
              <Link href="/me">내 페이지</Link>
              <form action={logout}><button className="link">로그아웃</button></form>
            </> : <Link href="/login">로그인</Link>}
          </nav>
        </header>
        <main>{children}</main>
        <footer>
          <p>{SITE_NAME}</p>
          <p><Link href="/stats">숫자로 보기</Link></p>
        </footer>
      </body>
    </html>
  );
}

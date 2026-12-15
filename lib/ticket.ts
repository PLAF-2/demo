// 화면의 티켓(components/ticket.tsx)과 이미지로 저장하는 티켓(lib/year-ticket.tsx)이 함께 쓰는 정보.
import type { Logo } from "./logos.ts";
import { logoOf } from "./logos.ts";
import type { TicketRow } from "./queries.ts";

export type TicketData = {
  id: string; band: string; title: string | null; venue: string; date: string; time: string | null;
  no: number; photo: string | null; logo: Logo | null; ink: number; pos?: Pos | null;
};

/** 티켓 칸 안에서 사진을 어디에 둘지. x, y는 0~100(%), z는 확대 배율(1~3) */
export type Pos = { x: number; y: number; z: number };
export const CENTER: Pos = { x: 50, y: 50, z: 1 };
const clamp = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo);
export const parsePos = (s: string | null | undefined): Pos => {
  const [x, y, z] = String(s ?? "").split(",").map(Number);
  return s ? { x: clamp(x, 0, 100), y: clamp(y, 0, 100), z: clamp(z, 1, 3) } : CENTER;
};
export const posText = (p: Pos) => `${Math.round(p.x * 10) / 10},${Math.round(p.y * 10) / 10},${Math.round(p.z * 100) / 100}`;
/** 화면에서 쓰는 모양. 이미지로 저장할 때도 같은 계산을 한다(lib/card.tsx의 crop) */
export const posStyle = (p: Pos) => ({ objectPosition: `${p.x}% ${p.y}%`, transform: p.z > 1 ? `scale(${p.z})` : undefined, transformOrigin: `${p.x}% ${p.y}%` });

export const THEMES = { dream: "몽환", photo: "사진", paper: "종이" } as const;
export type Theme = keyof typeof THEMES;
export const asTheme = (s: unknown): Theme => (typeof s === "string" && s in THEMES ? (s as Theme) : "dream");

export const fromRec = (r: TicketRow, no: number): TicketData => ({
  id: r.id, band: r.band, title: r.event ?? r.show_title, venue: r.venue, date: r.date, time: r.time,
  no, photo: r.photos[0] ? `/uploads/${r.photos[0]}` : null, logo: logoOf(r), ink: r.ink, pos: parsePos(r.pos),
});

export const stubDate = (date: string) => {
  const [y, m, d] = date.split("-");
  return { y, md: `${m}.${d}` };
};
export const ticketNo = (n: number) => `NO.${String(n).padStart(3, "0")}`;

/** 기록마다 늘 같은 바코드. 막대 굵기(1~3)의 배열. */
export function bars(seed: string, n = 30) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Array.from({ length: n }, () => {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return 1 + ((h >>> 0) % 3);
  });
}

// 기본 밴드의 로고. 각 밴드 공식 유튜브 채널의 프로필(김승주는 배너) 이미지를 600px로 줄인 것.
// 파일은 public/logos/<slug>.webp. 사용자가 밴드 폴더를 만들며 올린 로고는 /uploads/ 아래에 있다.
export const LOGOS: Record<string, { bg: string; source: string }> = {
  redoor: { bg: "#FFFFFF", source: "https://www.youtube.com/@bandredoor1330" },
  이승윤: { bg: "#BEC9C5", source: "https://www.youtube.com/@leeseungyoon.official" },
  futurepeerclub: { bg: "#8AD600", source: "https://www.youtube.com/@FuturePeerClub" },
  포져군단: { bg: "#FFFFFF", source: "https://www.youtube.com/@poseridiott" },
  캔트비블루: { bg: "#182858", source: "https://www.youtube.com/@cant_beblue" },
  김승주: { bg: "#FFFFFF", source: "https://www.youtube.com/@5ta95ta9" },
};
export const defaultLogo = (slug: string) => (LOGOS[slug] ? { logo: `/logos/${encodeURIComponent(slug)}.webp`, logo_bg: LOGOS[slug].bg } : null);

export type Logo = { src: string; bg: string };
export const logoOf = (b: { logo: string | null; logo_bg: string | null }): Logo | null => (b.logo ? { src: b.logo, bg: b.logo_bg ?? "#FFFFFF" } : null);

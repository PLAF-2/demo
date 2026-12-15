const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
export function parts(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d, md: `${m}.${d}`, day: DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] };
}
export const longDate = (date: string) => {
  const p = parts(date);
  return `${p.y}년 ${p.m}월 ${p.d}일 (${p.day})`;
};
export const dotDate = (date: string) => date.replaceAll("-", ".");
export function ago(iso: string) {
  const min = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  if (min < 1440) return `${Math.floor(min / 60)}시간 전`;
  if (min < 43200) return `${Math.floor(min / 1440)}일 전`;
  return iso.slice(0, 10).replaceAll("-", ".");
}
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

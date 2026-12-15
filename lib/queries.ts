import { all, get } from "./db.ts";
import { matches, similar } from "./text.ts";

export type Song = { title: string; encore?: boolean };
export type Band = { id: string; name: string; aliases: string[]; slug: string; ink: number; logo: string | null; logo_bg: string | null; shows: number; records: number; fans: number };
export type Event = { id: string; name: string; slug: string; start_date: string; end_date: string; venue: string };
export type Show = {
  id: string; band_id: string; date: string; venue: string; title: string | null; event_id: string | null;
  time: string | null; band: string; band_slug: string; ink: number; logo: string | null; logo_bg: string | null; event: string | null; event_slug: string | null; records: number; attended: number;
};
export type Rec = {
  id: string; show_id: string; user_id: string; photos: string[]; ticket_photo: string | null; setlist: Song[]; review: string;
  card_style: string; seat: string | null; created_at: string; nickname: string; date: string; venue: string; show_title: string | null;
  time: string | null; band: string; band_slug: string; ink: number; logo: string | null; logo_bg: string | null; event: string | null; likes: number; comments: number;
};
export type Comment = { id: string; user_id: string; nickname: string; body: string; created_at: string };

const HIDE_AT = 3; // 신고 3건이면 숨김 (F7-1)
const visible = (col: string) => `(SELECT count(*) FROM reports WHERE target_id = ${col}) < ${HIDE_AT}`;

const BAND = `SELECT b.id, b.name, b.aliases, b.slug, b.ink, b.logo, b.logo_bg,
  (SELECT count(*) FROM shows WHERE band_id = b.id) shows,
  (SELECT count(*) FROM records r JOIN shows s ON s.id = r.show_id WHERE s.band_id = b.id AND ${visible("r.id")}) records,
  (SELECT count(DISTINCT a.user_id) FROM attendances a JOIN shows s ON s.id = a.show_id WHERE s.band_id = b.id) fans
  FROM bands b`;
type BandRow = Omit<Band, "aliases"> & { aliases: string };
const toBand = (b: BandRow): Band => ({ ...b, aliases: JSON.parse(b.aliases) });

export const bands = () => all<BandRow>(`${BAND} ORDER BY records DESC, b.created_at DESC`).map(toBand);
export const bandBySlug = (slug: string) => {
  const b = get<BandRow>(`${BAND} WHERE b.slug = ?`, slug);
  return b && toBand(b);
};
export const searchBands = (q: string) => bands().filter((b) => matches(q, [b.name, ...b.aliases]));
export const similarBands = (names: string[]) =>
  bands().filter((b) => names.some((n) => [b.name, ...b.aliases].some((x) => similar(n, x))));

const SHOW = `SELECT s.id, s.band_id, s.date, s.venue, s.title, s.event_id, s.time, b.name band, b.slug band_slug, b.ink, b.logo, b.logo_bg,
  e.name event, e.slug event_slug,
  (SELECT count(*) FROM records r WHERE r.show_id = s.id AND ${visible("r.id")}) records,
  (SELECT count(*) FROM attendances a WHERE a.show_id = s.id) attended
  FROM shows s JOIN bands b ON b.id = s.band_id LEFT JOIN events e ON e.id = s.event_id`;
export const showById = (id: string) => get<Show>(`${SHOW} WHERE s.id = ?`, id);
export const showsOfBand = (id: string) => all<Show>(`${SHOW} WHERE s.band_id = ? ORDER BY s.date DESC`, id);
export const showsOfEvent = (id: string) => all<Show>(`${SHOW} WHERE s.event_id = ? ORDER BY s.date, s.created_at`, id);
export const showsOnDay = (bandId: string, date: string) => all<Show>(`${SHOW} WHERE s.band_id = ? AND s.date = ?`, bandId, date);
export const attendedWithoutRecord = (userId: string) =>
  all<Show>(`${SHOW} WHERE s.id IN (SELECT show_id FROM attendances WHERE user_id = ?1)
    AND s.id NOT IN (SELECT show_id FROM records WHERE user_id = ?1) ORDER BY s.date DESC`, userId);
export const didAttend = (userId: string | undefined, showId: string) =>
  !!userId && !!get("SELECT 1 x FROM attendances WHERE user_id = ? AND show_id = ?", userId, showId);

export const events = () => all<Event>("SELECT id, name, slug, start_date, end_date, venue FROM events ORDER BY start_date DESC");
export const eventBySlug = (slug: string) => events().find((e) => e.slug === slug);
export const similarEvents = (name: string, start: string, end: string) =>
  events().filter((e) => similar(e.name, name) && e.start_date <= end && e.end_date >= start);

const REC = `SELECT r.id, r.show_id, r.user_id, r.photos, r.ticket_photo, r.setlist, r.review, r.card_style, r.seat, r.created_at,
  u.nickname, s.date, s.venue, s.title show_title, s.time, b.name band, b.slug band_slug, b.ink, b.logo, b.logo_bg, e.name event,
  (SELECT count(*) FROM reactions WHERE record_id = r.id) likes,
  (SELECT count(*) FROM comments c WHERE c.record_id = r.id AND ${visible("c.id")}) comments
  FROM records r JOIN users u ON u.id = r.user_id JOIN shows s ON s.id = r.show_id
  JOIN bands b ON b.id = s.band_id LEFT JOIN events e ON e.id = s.event_id WHERE ${visible("r.id")}`;
type RecRow = Omit<Rec, "photos" | "setlist"> & { photos: string; setlist: string };
const toRec = (r: RecRow): Rec =>
  ({ ...r, photos: JSON.parse(r.photos), setlist: JSON.parse(r.setlist) });

export const recordById = (id: string) => {
  const r = get<RecRow>(`${REC} AND r.id = ?`, id);
  return r && toRec(r);
};
export const recentRecords = (n: number) => all<RecRow>(`${REC} ORDER BY r.created_at DESC LIMIT ?`, n).map(toRec);
export const recordsOfShow = (id: string) => all<RecRow>(`${REC} AND r.show_id = ? ORDER BY likes DESC, r.created_at`, id).map(toRec);
export const recordsOfBand = (id: string, n = 60) => all<RecRow>(`${REC} AND s.band_id = ? ORDER BY r.created_at DESC LIMIT ?`, id, n).map(toRec);
export const recordsOfUser = (id: string) => all<RecRow>(`${REC} AND r.user_id = ? ORDER BY s.date DESC, r.created_at DESC`, id).map(toRec);

export const commentsOf = (recordId: string) =>
  all<Comment>(`SELECT c.id, c.user_id, c.body, c.created_at, u.nickname FROM comments c JOIN users u ON u.id = c.user_id
    WHERE c.record_id = ? AND ${visible("c.id")} ORDER BY c.created_at`, recordId);
export const didLike = (userId: string | undefined, recordId: string) =>
  !!userId && !!get("SELECT 1 x FROM reactions WHERE user_id = ? AND record_id = ?", userId, recordId);

export const songsOfBand = (bandId: string) =>
  all<{ t: string }>(`SELECT json_extract(j.value, '$.title') t FROM records r JOIN shows s ON s.id = r.show_id, json_each(r.setlist) j
    WHERE s.band_id = ? GROUP BY t ORDER BY count(*) DESC`, bandId).map((x) => x.t);

/** 발표용 지표. 시연 계정이 만든 것은 따로 센다. */
export function stats() {
  const one = (sql: string) => get<{ n: number }>(sql)!.n;
  const split = (table: string) => {
    const q = (ex: number) => one(`SELECT count(*) n FROM ${table} t JOIN users u ON u.id = t.${table === "bands" ? "created_by" : "user_id"} WHERE u.is_example = ${ex}`);
    return { real: q(0), example: q(1) };
  };
  const users = (ex: number) => one(`SELECT count(*) n FROM users WHERE is_example = ${ex} AND id <> 'system'`);
  const together = (ex: string) => one(`SELECT count(*) n FROM (SELECT r.show_id FROM records r JOIN users u ON u.id = r.user_id ${ex} GROUP BY r.show_id HAVING count(*) >= 3)`);
  const tTotal = together(""), tReal = together("WHERE u.is_example = 0");
  return {
    records: split("records"), bands: split("bands"), users: { real: users(0), example: users(1) },
    together: { real: tReal, example: tTotal - tReal },
    shares: one("SELECT count(*) n FROM metrics WHERE type = 'share'"),
    saves: one("SELECT count(*) n FROM metrics WHERE type = 'save'"),
    visits: one("SELECT count(*) n FROM metrics WHERE type = 'visit'"),
  };
}

/** 중복 확인 화면에 보여줄 비슷한 밴드 폴더 목록 */
export const similarList = (name: string, aliases: string) =>
  similarBands([name, ...aliases.split(",")].map((x) => x.trim()).filter(Boolean)).slice(0, 6).map((b) => ({
    href: `/bands/${encodeURIComponent(b.slug)}`, title: b.name,
    sub: [b.aliases.join(", "), `공연 ${b.shows}`, `기록 ${b.records}`].filter(Boolean).join(" · "),
  }));

/** 티켓 한 장. 개인 페이지에서만 쓰고, 화면과 이미지가 같은 모양을 그릴 수 있게 기록과 같은 이름의 칸을 쓴다. */
export type TicketRow = {
  id: string; show_id: string | null; band_id: string; date: string; time: string | null; venue: string; show_title: string | null;
  event: null; photo: string | null; pos: string | null; photos: string[]; band: string; band_slug: string; ink: number; logo: string | null; logo_bg: string | null; no: number;
};
const TICKET = `SELECT t.id, t.show_id, t.band_id, t.date, t.time, t.venue, t.title show_title, NULL event, t.photo, t.pos,
  b.name band, b.slug band_slug, b.ink, b.logo, b.logo_bg FROM tickets t JOIN bands b ON b.id = t.band_id`;

/** 내 티켓을 해마다 묶는다. 번호는 처음 다녀온 공연부터 NO.001 */
export function yearTickets(userId: string) {
  const rows = all<Omit<TicketRow, "photos" | "no">>(`${TICKET} WHERE t.user_id = ? ORDER BY t.date, coalesce(t.time, ''), t.created_at`, userId);
  const years = new Map<string, TicketRow[]>();
  rows.forEach((r, i) => {
    const y = r.date.slice(0, 4);
    years.set(y, [...(years.get(y) ?? []), { ...r, photos: r.photo ? [r.photo] : [], no: i + 1 }]);
  });
  return new Map([...years].sort((a, b) => b[0].localeCompare(a[0])));
}
export const ticketOf = (userId: string, id: string) => {
  for (const list of yearTickets(userId).values()) for (const t of list) if (t.id === id) return t;
};
export const ticketCount = (userId: string) => get<{ n: number }>("SELECT count(*) n FROM tickets WHERE user_id = ?", userId)!.n;

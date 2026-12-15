"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { checkPassword, endSession, getUser, hashPassword, requireUser, safeNext, startSession } from "./auth.ts";
import { UPLOAD_DIR, get, newId, now, run, tx } from "./db.ts";
import { isDate } from "./format.ts";
import { recordById, showsOnDay, similarEvents, similarList } from "./queries.ts";
import { DEMO_LOGIN } from "./site.ts";
import { slugify } from "./text.ts";
import { picked, removeMedia, saveLogo, savePhoto } from "./upload.ts";
import { parsePos, posText } from "./ticket.ts";

export type Found = { href: string; title: string; sub: string };
export type FormState = { error?: string; found?: Found[]; foundKind?: "band" | "show" | "event"; values?: Record<string, string> };

const str = (f: FormData, k: string, max = 100) => String(f.get(k) ?? "").trim().slice(0, max);
const values = (f: FormData) =>
  Object.fromEntries([...f].filter(([k, v]) => typeof v === "string" && !k.startsWith("$") && k !== "password")) as Record<string, string>;

// ── 계정 ─────────────────────────────────────────
export async function signup(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email", 200).toLowerCase(), nickname = str(f, "nickname", 16), pw = String(f.get("password") ?? "");
  const fail = (error: string) => ({ error, values: values(f) });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("이메일 주소를 다시 확인해 주세요.");
  if (nickname.length < 2) return fail("닉네임은 2자 이상으로 적어 주세요.");
  if (pw.length < 8) return fail("비밀번호는 8자 이상으로 적어 주세요.");
  if (get("SELECT 1 x FROM users WHERE email = ?", email)) return fail("이미 가입한 이메일이에요. 로그인해 주세요.");
  if (get("SELECT 1 x FROM users WHERE nickname = ?", nickname)) return fail("이미 쓰고 있는 닉네임이에요.");
  const id = newId();
  run("INSERT INTO users VALUES (?, ?, ?, ?, 0, ?)", id, email, hashPassword(pw), nickname, now());
  await startSession(id);
  redirect(safeNext(f.get("next")));
}
export async function login(_: FormState, f: FormData): Promise<FormState> {
  const u = get<{ id: string; password: string | null }>("SELECT id, password FROM users WHERE email = ?", str(f, "email", 200).toLowerCase());
  if (!u || !checkPassword(String(f.get("password") ?? ""), u.password))
    return { error: "이메일이나 비밀번호가 맞지 않아요.", values: values(f) };
  await startSession(u.id);
  redirect(safeNext(f.get("next")));
}
export async function demoLogin(f: FormData) {
  if (!DEMO_LOGIN) return;
  const u = get<{ id: string }>("SELECT id FROM users WHERE id = ? AND is_example = 1 AND id <> 'system'", str(f, "id"));
  if (!u) return;
  await endSession();
  await startSession(u.id);
  redirect(safeNext(f.get("next")));
}
export async function logout() {
  await endSession();
  redirect("/");
}
export async function rename(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser("/me");
  const nickname = str(f, "nickname", 16);
  if (nickname.length < 2) return { error: "닉네임은 2자 이상으로 적어 주세요.", values: values(f) };
  if (get("SELECT 1 x FROM users WHERE nickname = ? AND id <> ?", nickname, me.id)) return { error: "이미 쓰고 있는 닉네임이에요.", values: values(f) };
  run("UPDATE users SET nickname = ? WHERE id = ?", nickname, me.id);
  revalidatePath("/", "layout");
  return {};
}

// ── 밴드 · 공연 · 행사 ─────────────────────────────
function freeSlug(table: "bands" | "events", name: string) {
  const base = slugify(name);
  for (let i = 1; ; i++) {
    const s = i === 1 ? base : `${base}-${i}`;
    if (!get(`SELECT 1 x FROM ${table} WHERE slug = ?`, s)) return s;
  }
}

export async function createBand(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser("/bands/new");
  const name = str(f, "name", 40);
  const aliases = str(f, "aliases", 120).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5);
  if (!name) return { error: "밴드 이름을 적어 주세요.", values: values(f) };
  if (f.get("confirmed") !== `band:${name}|${str(f, "aliases", 120)}`) {
    const found = similarList(name, aliases.join(","));
    if (found.length) return { foundKind: "band", values: values(f), found };
  }
  let logo: { logo: string; logo_bg: string } | null = null;
  const file = picked(f.get("logo"));
  if (file) {
    try { logo = await saveLogo(file); } catch { return { error: "로고 이미지를 읽지 못했어요. PNG나 JPG로 다시 올려 주세요.", values: values(f) }; }
  }
  const slug = freeSlug("bands", name);
  const n = get<{ n: number }>("SELECT count(*) n FROM bands")!.n;
  run("INSERT INTO bands (id, name, aliases, slug, ink, is_example, created_by, created_at, logo, logo_bg) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)",
    newId(), name, JSON.stringify(aliases), slug, n, me.id, now(), logo?.logo ?? null, logo?.logo_bg ?? null);
  revalidatePath("/", "layout");
  redirect(`/bands/${encodeURIComponent(slug)}/shows/new`);
}

export async function createShow(_: FormState, f: FormData): Promise<FormState> {
  const band = get<{ id: string; slug: string }>("SELECT id, slug FROM bands WHERE id = ?", str(f, "band"));
  if (!band) return { error: "밴드를 찾을 수 없어요." };
  const me = await requireUser(`/bands/${encodeURIComponent(band.slug)}/shows/new`);
  const v = values(f);
  const fail = (error: string): FormState => ({ error, values: v });
  const date = str(f, "date"), venue = str(f, "venue", 60), title = str(f, "title", 60) || null;
  const time = /^\d{2}:\d{2}$/.test(str(f, "time")) ? str(f, "time") : null;
  const confirmed = String(f.get("confirmed") ?? "");
  if (!isDate(date)) return fail("공연 날짜를 골라 주세요.");
  if (!venue) return fail("공연장을 적어 주세요.");

  const same = showsOnDay(band.id, date);
  const exact = same.find((s) => s.venue.replace(/\s/g, "") === venue.replace(/\s/g, ""));
  if (exact) redirect(`/shows/${exact.id}/record?already=1`);
  if (same.length && confirmed !== `show:${date}` && !confirmed.startsWith(`event:${date}:`))
    return { foundKind: "show", values: v, found: same.map((s) => ({ href: `/shows/${s.id}`, title: `${s.date.replaceAll("-", ".")} ${s.venue}`, sub: `${s.title ?? "공연"} · 기록 ${s.records}` })) };

  let eventId: string | null = null;
  let newEvent: null | { name: string; start: string; end: string } = null;
  const ev = str(f, "event");
  if (ev && ev !== "new") {
    const e = get<{ id: string; start_date: string; end_date: string }>("SELECT * FROM events WHERE id = ?", ev);
    if (!e) return fail("행사를 찾을 수 없어요.");
    if (date < e.start_date || date > e.end_date) return fail("공연 날짜가 행사 기간을 벗어나요. 날짜나 행사를 확인해 주세요.");
    eventId = e.id;
  } else if (ev === "new") {
    const name = str(f, "eventName", 60), start = str(f, "eventStart") || date, end = str(f, "eventEnd") || start;
    if (!name) return fail("행사 이름을 적어 주세요.");
    if (!isDate(start) || !isDate(end) || start > end) return fail("행사 기간을 확인해 주세요.");
    if (date < start || date > end) return fail("공연 날짜가 행사 기간을 벗어나요. 날짜를 확인해 주세요.");
    if (confirmed !== `event:${date}:${name}`) {
      const found = similarEvents(name, start, end);
      if (found.length)
        return { foundKind: "event", values: v, found: found.map((e) => ({ href: e.id, title: e.name, sub: `${e.start_date.replaceAll("-", ".")} · ${e.venue}` })) };
    }
    newEvent = { name, start, end };
  }
  const id = newId();
  tx(() => {
    if (newEvent) {
      eventId = newId();
      run("INSERT INTO events VALUES (?, ?, ?, ?, ?, ?, ?, ?)", eventId, newEvent.name, freeSlug("events", newEvent.name), newEvent.start, newEvent.end, venue, me.id, now());
    }
    run("INSERT INTO shows (id, band_id, date, venue, title, event_id, created_by, created_at, time) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      id, band.id, date, venue, title, eventId, me.id, now(), time);
  });
  revalidatePath("/", "layout");
  redirect(`/shows/${id}/record`);
}

// ── 티켓 (개인 페이지에서만 보인다) ─────────────────
export async function createTicket(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser("/me/tickets/new");
  const v = values(f);
  const fail = (error: string): FormState => ({ error, values: v });
  const band = get<{ id: string }>("SELECT id FROM bands WHERE id = ?", str(f, "band"));
  const date = str(f, "date"), venue = str(f, "venue", 60), title = str(f, "title", 60) || null;
  const time = /^\d{2}:\d{2}$/.test(str(f, "time")) ? str(f, "time") : null;
  if (!band) return fail("밴드를 골라 주세요.");
  if (!isDate(date)) return fail("공연 날짜를 골라 주세요.");
  if (!venue) return fail("공연장을 적어 주세요.");
  const show = get<{ id: string }>("SELECT id FROM shows WHERE id = ? AND band_id = ? AND date = ?", str(f, "show"), band.id, date)
    ?? showsOnDay(band.id, date).find((s) => s.venue.replace(/\s/g, "") === venue.replace(/\s/g, ""));
  const pos = posText(parsePos(str(f, "pos", 40) || null));
  const editId = str(f, "ticket");
  const old = editId ? get<{ photo: string | null }>("SELECT photo FROM tickets WHERE id = ? AND user_id = ?", editId, me.id) : undefined;
  if (editId && !old) return fail("고칠 티켓을 찾을 수 없어요.");
  const file = picked(f.get("photo"));
  let photo: string | null = old && !f.get("dropPhoto") ? old.photo : null;
  if (file) {
    try { photo = await savePhoto(file); } catch { return fail("사진을 읽지 못했어요. JPG나 PNG 사진으로 다시 올려 주세요."); }
  }
  if (old) {
    run("UPDATE tickets SET band_id = ?, show_id = ?, date = ?, time = ?, venue = ?, title = ?, photo = ?, pos = ? WHERE id = ? AND user_id = ?",
      band.id, show?.id ?? null, date, time, venue, title, photo, pos, editId, me.id);
    if (old.photo && old.photo !== photo) await removeMedia([old.photo]);
  } else
    run("INSERT INTO tickets (id, user_id, band_id, show_id, date, time, venue, title, photo, pos, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      newId(), me.id, band.id, show?.id ?? null, date, time, venue, title, photo, pos, now());
  revalidatePath("/me");
  redirect(`/me?year=${date.slice(0, 4)}&made=${old ? "edit" : "1"}`);
}
export async function deleteTicket(f: FormData) {
  const me = await requireUser("/me");
  const t = get<{ photo: string | null }>("SELECT photo FROM tickets WHERE id = ? AND user_id = ?", str(f, "ticket"), me.id);
  if (!t) return;
  run("DELETE FROM tickets WHERE id = ? AND user_id = ?", str(f, "ticket"), me.id);
  await removeMedia([t.photo]);
  revalidatePath("/me");
}

// ── 소셜 ─────────────────────────────────────────
export async function toggleAttend(f: FormData) {
  const show = str(f, "show");
  const me = await requireUser(`/shows/${show}`);
  if (!get("SELECT 1 x FROM shows WHERE id = ?", show)) return;
  const hasRecord = get("SELECT 1 x FROM records WHERE user_id = ? AND show_id = ?", me.id, show);
  if (get("SELECT 1 x FROM attendances WHERE user_id = ? AND show_id = ?", me.id, show)) {
    if (!hasRecord) run("DELETE FROM attendances WHERE user_id = ? AND show_id = ?", me.id, show);
  } else run("INSERT INTO attendances VALUES (?, ?)", me.id, show);
  revalidatePath(`/shows/${show}`);
}
export async function toggleLike(f: FormData) {
  const id = str(f, "record");
  const me = await requireUser(`/records/${id}`);
  if (!recordById(id)) return;
  if (!run("DELETE FROM reactions WHERE user_id = ? AND record_id = ?", me.id, id).changes)
    run("INSERT INTO reactions VALUES (?, ?)", me.id, id);
  revalidatePath(`/records/${id}`);
}
export async function addComment(f: FormData) {
  const id = str(f, "record"), body = str(f, "body", 300);
  const me = await requireUser(`/records/${id}`);
  if (!body || !recordById(id)) return;
  run("INSERT INTO comments VALUES (?, ?, ?, ?, ?)", newId(), id, me.id, body, now());
  revalidatePath(`/records/${id}`);
}
export async function deleteComment(f: FormData) {
  const me = await getUser();
  if (me) run("DELETE FROM comments WHERE id = ? AND user_id = ?", str(f, "comment"), me.id);
  revalidatePath(`/records/${str(f, "record")}`);
}
export async function report(f: FormData) {
  const record = str(f, "record"), target = str(f, "comment") || record;
  const me = await requireUser(`/records/${record}`);
  run("INSERT OR IGNORE INTO reports VALUES (?, ?)", me.id, target);
  revalidatePath(`/records/${record}`);
}

// ── 기록 관리 ─────────────────────────────────────
export async function setCardStyle(id: string, style: string) {
  const me = await getUser();
  if (me && ["ticket", "photo", "paper", "poster", "setlist"].includes(style))
    run("UPDATE records SET card_style = ? WHERE id = ? AND user_id = ?", style, id, me.id);
}
export async function deleteRecord(f: FormData) {
  const id = str(f, "record");
  const me = await requireUser("/me");
  const r = recordById(id);
  if (!r || r.user_id !== me.id) return;
  run("DELETE FROM records WHERE id = ? AND user_id = ?", id, me.id);
  await removeMedia([...r.photos, r.ticket_photo]);
  revalidatePath("/", "layout");
  redirect("/me");
}
export async function track(type: "share" | "save" | "visit", recordId: string) {
  if (["share", "save", "visit"].includes(type) && recordById(String(recordId)))
    run("INSERT INTO metrics (type, record_id, created_at) VALUES (?, ?, ?)", type, recordId, now());
}

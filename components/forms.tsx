"use client";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { createBand, createShow, createTicket, login, rename, signup, type FormState, type Found } from "@/lib/actions";
import { Ticket } from "@/components/ticket";
import { shrink } from "@/components/record-form";
import type { Logo } from "@/lib/logos";
import { CENTER, parsePos, posText, type Pos } from "@/lib/ticket";

export function Submit({ children, className = "btn" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending}>{children}</button>;
}
const Err = ({ s }: { s: FormState }) => (s.error ? <p className="error" role="alert">{s.error}</p> : null);

export function LoginForm({ next }: { next: string }) {
  const [s, act] = useActionState(login, {});
  return (
    <form action={act} className="form">
      <input type="hidden" name="next" value={next} />
      <label>이메일<input name="email" type="email" required autoComplete="email" defaultValue={s.values?.email} /></label>
      <label>비밀번호<input name="password" type="password" required autoComplete="current-password" /></label>
      <Err s={s} />
      <Submit>로그인</Submit>
    </form>
  );
}
export function SignupForm({ next }: { next: string }) {
  const [s, act] = useActionState(signup, {});
  return (
    <form action={act} className="form">
      <input type="hidden" name="next" value={next} />
      <label>닉네임<input name="nickname" required minLength={2} maxLength={16} defaultValue={s.values?.nickname} /><small>공유 카드에 이 이름이 들어가요.</small></label>
      <label>이메일<input name="email" type="email" required autoComplete="email" defaultValue={s.values?.email} /></label>
      <label>비밀번호<input name="password" type="password" required minLength={8} autoComplete="new-password" /><small>8자 이상</small></label>
      <Err s={s} />
      <Submit>가입하기</Submit>
    </form>
  );
}
export function RenameForm({ nickname }: { nickname: string }) {
  const [s, act] = useActionState(rename, {});
  return (
    <form action={act} className="inline-form">
      <label>닉네임<input name="nickname" required minLength={2} maxLength={16} defaultValue={s.values?.nickname ?? nickname} /></label>
      <Submit className="btn ghost">바꾸기</Submit>
      <Err s={s} />
    </form>
  );
}

export function BandForm({ name: initial }: { name: string }) {
  const [s, act, pending] = useActionState(createBand, {});
  const [name, setName] = useState(initial);
  const [aliases, setAliases] = useState("");
  const [logo, setLogo] = useState<{ url: string; file: File } | null>(null);
  const [live, setLive] = useState<{ key: string; found: Found[] }>({ key: "", found: [] });
  const key = `${name.trim()}|${aliases.trim()}`;

  // 적는 동안 비슷한 폴더를 찾는다. 만들 때 서버가 한 번 더 확인한다.
  useEffect(() => {
    if (!name.trim()) return setLive({ key: "", found: [] });
    const stop = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/bands/similar?${new URLSearchParams({ name, aliases })}`, { signal: stop.signal });
        setLive({ key, found: await res.json() });
      } catch { /* 다음 입력이나 만들기 단계에서 다시 확인한다 */ }
    }, 200);
    return () => { clearTimeout(t); stop.abort(); };
  }, [key]);

  const asked = s.foundKind === "band" && `${s.values?.name?.trim()}|${s.values?.aliases?.trim()}` === key;
  const found = live.key === key && live.found.length ? live.found : asked ? s.found! : [];
  // 로고 파일은 폼이 다시 그려져도 남도록 상태에 들고 있다가 직접 보낸다
  const send = (form: HTMLFormElement, confirmed = false) => {
    const f = new FormData(form);
    f.delete("logo");
    if (logo) f.set("logo", logo.file);
    if (confirmed) f.set("confirmed", `band:${key}`);
    startTransition(() => act(f));
  };
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (!found.length) send(e.currentTarget); }}>
      <label>밴드 이름<input name="name" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
      <label>다르게 적는 이름 <em>선택</em><input name="aliases" maxLength={120} value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="한글 이름이면 영문, 영문 이름이면 한글" autoComplete="off" /><small>여러 개면 쉼표로 나눠 주세요. 어떤 이름으로 검색해도 이 폴더가 나와요.</small></label>
      <div className="field">
        <span>밴드 로고 <em>선택</em></span>
        <div className="logopick">
          <label className={`logodrop${logo ? " has" : ""}`}>
            {logo ? <img src={logo.url} alt="고른 로고" /> : <span>로고 이미지<br />고르기</span>}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (file) setLogo({ url: URL.createObjectURL(file), file }); }} />
          </label>
          <small>정사각형에 가까운 PNG가 가장 잘 어울려요. 밴드 공식 SNS의 프로필 이미지를 쓰면 좋아요. 없으면 그림이 대신 들어가요.{logo && <> <button type="button" className="link" onClick={() => setLogo(null)}>로고 빼기</button></>}</small>
        </div>
      </div>
      <Err s={s} />
      <div aria-live="polite">
        {found.length > 0 && (
          <div className="found">
            <p><b>혹시 이 밴드인가요?</b> 같은 밴드라면 이미 있는 폴더에 함께 기록해 주세요.</p>
            {found.map((f) => <Link key={f.href} href={f.href} className="found-item"><b>{f.title}</b><span>{f.sub}</span></Link>)}
            {/* 엔터로 실수로 넘어가지 않게 직접 눌러야만 만들어진다 */}
            <button type="button" className="btn ghost" disabled={pending} onClick={(e) => send(e.currentTarget.form!, true)}>모두 다른 밴드예요, 새로 만들기</button>
          </div>
        )}
      </div>
      {found.length === 0 && <button className="btn" disabled={pending}>{pending ? "만드는 중…" : "밴드 폴더 만들기"}</button>}
    </form>
  );
}

type EventOption = { id: string; name: string; start: string; end: string };
export function ShowForm({ band, events, today }: { band: string; events: EventOption[]; today: string }) {
  const [s, act, pending] = useActionState(createShow, {});
  const v = s.values ?? {};
  const [isEvent, setIsEvent] = useState(false);
  const [event, setEvent] = useState(events[0]?.id ?? "new");
  return (
    <form action={act} className="form">
      <input type="hidden" name="band" value={band} />
      <div className="two">
        <label>날짜<input name="date" type="date" required max={today} defaultValue={v.date ?? today} /></label>
        <label>시작 시간 <em>선택</em><input name="time" type="time" defaultValue={v.time} /></label>
      </div>
      <label>공연장<input name="venue" required maxLength={60} defaultValue={v.venue} placeholder="예: 롤링홀" /></label>
      <label>공연 이름 <em>선택</em><input name="title" maxLength={60} placeholder="단독 공연이나 투어 이름" defaultValue={v.title} /></label>
      <label className="check"><input type="checkbox" checked={isEvent} onChange={(e) => setIsEvent(e.target.checked)} />페스티벌이나 합동 공연의 일부예요</label>
      {isEvent && (
        <div className="subform">
          <label>행사
            <select value={event} onChange={(e) => setEvent(e.target.value)}>
              {events.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.start.replaceAll("-", ".")})</option>)}
              <option value="new">목록에 없어요, 새로 만들기</option>
            </select>
          </label>
          <input type="hidden" name="event" value={event} />
          {event === "new" && <>
            <label>행사 이름<input name="eventName" required maxLength={60} defaultValue={v.eventName} /></label>
            <div className="two">
              <label>시작일<input name="eventStart" type="date" defaultValue={v.eventStart} /></label>
              <label>종료일<input name="eventEnd" type="date" defaultValue={v.eventEnd} /></label>
            </div>
            <small>비워 두면 공연 날짜 하루짜리 행사로 만들어요.</small>
          </>}
        </div>
      )}
      <Err s={s} />
      {s.foundKind === "show" && (
        <div className="found" role="alert">
          <p><b>같은 날 공연이 이미 있어요.</b> 다녀온 공연이 맞으면 거기에 올려 주세요.</p>
          {s.found!.map((x) => <Link key={x.href} href={x.href} className="found-item"><b>{x.title}</b><span>{x.sub}</span></Link>)}
          <button className="btn ghost" name="confirmed" value={`show:${v.date}`} disabled={pending}>다른 공연이에요, 새로 만들기</button>
        </div>
      )}
      {s.foundKind === "event" && (
        <div className="found" role="alert">
          <p><b>혹시 이 행사인가요?</b></p>
          {s.found!.map((x) => <button type="button" key={x.href} className="found-item" onClick={() => setEvent(x.href)}><b>{x.title}</b><span>{x.sub}</span></button>)}
          <button className="btn ghost" name="confirmed" value={`event:${v.date}:${v.eventName}`} disabled={pending}>다른 행사예요, 새로 만들기</button>
        </div>
      )}
      {(!s.foundKind || (s.foundKind === "event" && event !== "new")) && (
        <button className="btn big" disabled={pending}>{pending ? "확인하는 중…" : "다음: 사진·동영상 올리기"}</button>
      )}
    </form>
  );
}

export type BandInfo = { id: string; name: string; ink: number; logo: Logo | null };
type TicketInit = { band: string; date: string; time: string; venue: string; title: string; show: string };
type TicketEdit = { id: string; photo: string | null; pos: string | null };
/** 개인 페이지의 티켓 만들기·고치기. 사진을 고르면 티켓 미리보기 위에서 끌어 위치를 맞추고 확대할 수 있다. */
export function TicketForm({ bands, init, nextNo, today, edit }: { bands: BandInfo[]; init: TicketInit; nextNo: number; today: string; edit?: TicketEdit }) {
  const [s, act, pending] = useActionState(createTicket, {});
  const [f, setF] = useState(init);
  const [photo, setPhoto] = useState<{ url: string; blob: Blob | null } | null>(edit?.photo ? { url: `/uploads/${edit.photo}`, blob: null } : null);
  const [pos, setPos] = useState<Pos>(() => parsePos(edit?.pos));
  const [photoError, setPhotoError] = useState("");
  const drag = useRef<{ id: number; x: number; y: number; from: Pos } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const set = (k: keyof TicketInit) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const band = bands.find((b) => b.id === f.band) ?? bands[0];

  async function pick(file?: File) {
    if (!file) return;
    try {
      const blob = await shrink(file);
      const bmp = await createImageBitmap(blob);
      // 세로로 긴 사진은 얼굴이 대개 위쪽에 있어서 처음부터 위쪽을 보여 준다
      setPos(bmp.height > bmp.width ? { x: 50, y: 28, z: 1 } : CENTER);
      setPhoto({ url: URL.createObjectURL(blob), blob });
      setPhotoError("");
    } catch { setPhotoError("열 수 없는 사진이에요. JPG나 PNG로 올려 주세요."); }
  }
  // 끈 만큼 사진이 따라 움직이도록 object-position(%) 변화량을 계산한다
  function move(e: React.PointerEvent) {
    const d = drag.current;
    const img = box.current?.querySelector<HTMLImageElement>(".tk-photo");
    if (!d || d.id !== e.pointerId || !img?.naturalWidth) return;
    const r = img.parentElement!.getBoundingClientRect();
    const k = Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight);
    const over = (size: number, boxLen: number) => boxLen * (d.from.z - 1) + d.from.z * (size * k - boxLen);
    const ox = over(img.naturalWidth, r.width), oy = over(img.naturalHeight, r.height);
    const clamp = (n: number) => Math.min(100, Math.max(0, n));
    setPos({ ...d.from, x: ox > 1 ? clamp(d.from.x - ((e.clientX - d.x) * 100) / ox) : d.from.x, y: oy > 1 ? clamp(d.from.y - ((e.clientY - d.y) * 100) / oy) : d.from.y });
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    data.delete("photo");
    if (photo?.blob) data.set("photo", photo.blob, "photo.jpg");
    startTransition(() => act(data));
  }
  const ticket = <Ticket t={{ id: band.id + f.date, band: band.name, title: f.title || null, venue: f.venue || "공연장", date: f.date || today, time: f.time || null, no: nextNo, photo: photo?.url ?? null, logo: band.logo, ink: band.ink, pos }} />;
  const fileInput = <input type="file" name="photo" accept="image/*" onChange={async (e) => { const el = e.currentTarget; await pick(el.files?.[0]); el.value = ""; }} />;
  return (
    <form onSubmit={submit} className="form showform">
      <div className="showform-ticket">
        {photo ? <>
          <div ref={box} className="tk-adjust" aria-label="티켓 사진 위치. 끌어서 옮겨요"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: pos }; }}
            onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
            {ticket}
            <span className="tk-pick-hint">끌어서 위치 맞추기</span>
          </div>
          <div className="tk-tools">
            <label className="tk-zoom">확대<input type="range" min={1} max={3} step={0.01} value={pos.z} onChange={(e) => setPos((p) => ({ ...p, z: Number(e.target.value) }))} /></label>
            <button type="button" className="chip" onClick={() => setPos(CENTER)}>가운데로</button>
            <label className="chip tk-change">사진 바꾸기{fileInput}</label>
            <button type="button" className="link" onClick={() => setPhoto(null)}>사진 빼기</button>
          </div>
        </> : (
          <label className="tk-pick">
            {ticket}
            <span className="tk-pick-hint">사진을 고르면 티켓이 돼요</span>
            {fileInput}
          </label>
        )}
        {photoError && <p className="error" role="alert">{photoError}</p>}
      </div>
      {edit && <input type="hidden" name="ticket" value={edit.id} />}
      {edit && !photo && edit.photo && <input type="hidden" name="dropPhoto" value="1" />}
      <input type="hidden" name="pos" value={posText(pos)} />
      <input type="hidden" name="show" value={f.show} />
      <label>밴드
        <select name="band" value={f.band} onChange={set("band")}>{bands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
      </label>
      <div className="two">
        <label>날짜<input name="date" type="date" required max={today} value={f.date} onChange={set("date")} /></label>
        <label>시작 시간 <em>선택</em><input name="time" type="time" value={f.time} onChange={set("time")} /></label>
      </div>
      <label>공연장<input name="venue" required maxLength={60} value={f.venue} onChange={set("venue")} placeholder="예: 롤링홀" /></label>
      <label>공연 이름 <em>선택</em><input name="title" maxLength={60} placeholder="단독 공연이나 투어 이름" value={f.title} onChange={set("title")} /></label>
      <Err s={s} />
      <button className="btn big" disabled={pending}>{pending ? "저장하는 중…" : edit ? "고친 티켓 저장" : "티켓 만들기"}</button>
      <small>티켓은 내 페이지에서만 보여요. 다른 사람에게는 보이지 않아요.</small>
    </form>
  );
}

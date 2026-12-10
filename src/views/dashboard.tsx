"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ViewProps } from ".";
import { niceScale, Ring, StackBars, type Col } from "@/kit/charts";
import {
  activePeople,
  attendanceRate,
  byProject,
  change,
  daily,
  doneIn,
  greeting,
  idleOn,
  leaveDays,
  mark,
  onTimeRate,
  openTasks,
  person,
  personHours,
  previous,
  productivity,
  project,
  range,
  reviewLeave,
  S,
  startTimer,
  stopTimer,
  teamPeople,
  timerOf,
  todayMins,
  toggleTask,
  trackedHours,
  useData,
} from "@/kit/data";
import { clock, fmtDate, fmtDayLong, fmtH0, fmtMins, num, pct, stLabel, prioLabel } from "@/kit/format";
import { exportEntries, openLogTime, openRequestLeave, openStartTimer } from "@/kit/forms";
import { Icon, type IconName } from "@/kit/icon";
import { openMenu, toast } from "@/kit/layers";
import { bump, dur, fadeIn, Flip, gsap, qsa, reduced, revealCards, whenSeen } from "@/kit/motion";
import { href, navigate, useQuery } from "@/kit/router";
import { DAY, dayIndex, now, THIS_WEEK } from "@/kit/time";
import type { PresenceState } from "@/kit/types";
import { Avatar, CountUp, LiveMins, Pill, Seg, usePlay, useNow, type Tone } from "@/kit/ui";

export const PRESENCE: Record<PresenceState, { label: string; tone: Tone }> = {
  working: { label: "Bekerja", tone: "good" },
  meeting: { label: "Sedang rapat", tone: "warn" },
  break: { label: "Istirahat", tone: "info" },
  offline: { label: "Offline", tone: "plain" },
  leave: { label: "Cuti", tone: "accent" },
};
export const ENTRY_TONE: Record<string, Tone> = { approved: "good", pending: "warn", draft: "plain", rejected: "bad" };
const shortDay = (t: number) => new Date(t).toLocaleDateString("id-ID", { month: "short", day: "2-digit" });
const Delta = ({ d }: { d: number }) => (
  <span className={`delta delta--${d >= 0 ? "up" : "down"}`}>
    {d >= 0 ? "↑" : "↓"} {Math.abs(d * 100).toFixed(1).replace(".", ",")}%
  </span>
);
const Dots = ({ label, items }: { label: string; items: Parameters<typeof openMenu>[1] }) => (
  <button type="button" className="dots" aria-label={label} onClick={(e) => openMenu(e.currentTarget, items, { align: "end", label })}>
    <Icon name="dots" />
  </button>
);

function Kpi({ icon, label, value, format, delta, sub, to }: { icon: IconName; label: string; value: number; format: (n: number) => string; delta: number; sub: string; to: string }) {
  return (
    <a className="kpi dkpi" href={to} data-lift>
      <span className="dkpi__ico">
        <Icon name={icon} />
      </span>
      <span className="dkpi__text">
        <span className="dkpi__label">{label}</span>
        <span className="dkpi__row">
          <CountUp className="dkpi__value" value={value} format={format} />
          <Delta d={delta} />
        </span>
        <small className="dkpi__sub">{sub}</small>
      </span>
    </a>
  );
}

function Hero() {
  useData();
  const [by, setBy] = useQuery("chart", "hours");
  const r = range();
  const tick = useNow(3e4);
  const data: Col[] = useMemo(
    () =>
      by === "projects"
        ? byProject(r).map((x) => ({ key: x.project.id, label: x.project.name.split(" ")[0], tip: x.project.name, a: x.h, b: 0 }))
        : by === "employees"
          ? teamPeople().map((p) => ({ key: p.id, label: p.name.split(" ")[0], tip: `${p.name} · ${p.role}`, a: personHours(p.id, r), b: r.days.reduce((s, d) => s + idleOn(p.id, d), 0) }))
          : daily(r).map((x) => ({
              key: String(x.d),
              label: shortDay(x.t),
              tip: new Date(x.t).toLocaleDateString("id-ID", { weekday: "short", month: "short", day: "numeric", year: "numeric" }),
              a: x.productive,
              b: x.idle,
              muted: [0, 6].includes(new Date(x.t).getDay()),
            })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [by, r.label, S.view.team, tick],
  );
  const total = trackedHours(r);
  const d = change(total, trackedHours(previous(r)));
  const every = data.length > 12 ? Math.ceil(data.length / 7) : 1;
  return (
    <section className="card dhero" aria-labelledby="dh-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="dh-t">Ringkasan jam tercatat</h2>
          <p>
            {r.label}
            {S.view.team === "all" ? "" : ` · ${S.view.team}`}
          </p>
        </div>
        <Seg
          label="Grafik berdasarkan"
          value={by}
          onChange={setBy}
          options={[
            { id: "hours", label: "Jam" },
            { id: "projects", label: "Proyek" },
            { id: "employees", label: "Karyawan" },
          ]}
        />
        <Dots
          label="Opsi grafik"
          items={[
            { label: "Buka laporan jam kerja", icon: "chartSq", run: () => navigate("reports/hours") },
            { label: "Ekspor catatan waktu (CSV)", icon: "download", run: exportEntries },
          ]}
        />
      </div>
      <StackBars data={data} fill height={232} every={every} axis={(v) => num(v)} format={(v) => `${v.toFixed(+(v < 10)).replace(".", ",")}j`} names={by === "projects" ? ["Tercatat", ""] : ["Produktif", "Idle"]} />
      <div className="dhero__foot">
        <span className="dhero__key">
          <i className="legend-dot legend-dot--a" />
          {by === "projects" ? "Jam tercatat" : "Jam produktif"}
        </span>
        {by !== "projects" && (
          <span className="dhero__key">
            <i className="legend-dot legend-dot--b" />
            Jam idle
          </span>
        )}
        <span className="dhero__total">
          Total <CountUp value={total} format={fmtH0} />
          <Delta d={d} />
        </span>
      </div>
    </section>
  );
}

function TimerClock({ since }: { since: number }) {
  return (
    <span className="mytimer__clock" aria-live="off">
      {clock(useNow(1e3) - since)}
    </span>
  );
}
function MyTimer() {
  useData();
  const me = S.me;
  const tm = timerOf(me);
  const pr = project(tm?.project);
  const recent = useMemo(
    () =>
      [
        ...new Set(
          S.entries
            .filter((e) => e.person === me)
            .sort((a, b) => b.start - a.start)
            .map((e) => `${e.project}|${e.task}`),
        ),
      ].slice(0, 2),
    [me],
  );
  const day = (person(me)!.capacity / 5) * 60;
  return (
    <section className="slab mytimer" aria-label="Timer Anda">
      <div className="mytimer__top">
        <span className={`mytimer__live${tm ? " is-on" : ""}`}>
          <i />
          {tm ? "Sedang berjalan" : "Tidak ada timer berjalan"}
        </span>
        <span className="muted">
          <LiveMins id={me} format={fmtMins} /> hari ini
        </span>
      </div>
      {tm && pr ? (
        <>
          <TimerClock since={tm.since} />
          <p className="mytimer__what">
            <i className={`pmark pmark--${pr.hue}`} />
            <b>{tm.task}</b>
            <span className="muted"> · {pr.name}</span>
          </p>
          <div className="mytimer__btns">
            <button
              type="button"
              className="btn btn--sm magnetic"
              onClick={(e) => {
                bump(e.currentTarget);
                const r = stopTimer(me);
                if (r) toast(`${fmtMins(r.mins)} ditambahkan ke timesheet Anda`);
              }}
            >
              <Icon name="stop" />
              Berhenti
            </button>
            <button type="button" className="btn btn--sm btn--line" onClick={() => openStartTimer()}>
              <Icon name="refresh" />
              Ganti
            </button>
          </div>
        </>
      ) : (
        <>
          <span className="mytimer__clock is-idle">0:00:00</span>
          <div className="mytimer__btns">
            {recent.map((k) => {
              const [p, t] = k.split("|");
              return (
                <button
                  key={k}
                  type="button"
                  className="btn btn--sm btn--line"
                  onClick={() => {
                    startTimer(me, p, t);
                    toast(`Timer dimulai · ${t}`);
                  }}
                >
                  <Icon name="play" />
                  {t}
                </button>
              );
            })}
            <button type="button" className="btn btn--sm" onClick={() => openStartTimer()}>
              <Icon name="plus" />
              Baru
            </button>
          </div>
        </>
      )}
      <span className="mytimer__meter" role="meter" aria-label="Hari ini dibanding 8 jam kerja Anda" aria-valuenow={Math.round(todayMins(me))} aria-valuemin={0} aria-valuemax={day}>
        <i style={{ transform: `scaleX(${Math.min(1, todayMins(me) / day)})` }} />
      </span>
    </section>
  );
}

function Productivity() {
  useData();
  const p = productivity();
  const parts = [
    { id: "p", tone: "a", label: "Produktif", v: p.productive, f: p.share.productive },
    { id: "i", tone: "b", label: "Idle", v: p.idle, f: p.share.idle },
    { id: "o", tone: "c", label: "Offline", v: p.offline, f: p.share.offline },
  ];
  return (
    <section className="card dprod" aria-labelledby="dp-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="dp-t">Produktivitas</h2>
        </div>
        <Dots label="Opsi produktivitas" items={[{ label: "Buka laporan produktivitas", icon: "chartSq", run: () => navigate("reports/productivity") }]} />
      </div>
      <div className="dprod__body">
        <Ring parts={parts.map((x) => ({ id: x.id, v: x.v, tone: x.tone }))} size={128} label="Produktif" />
        <ul className="dprod__legend">
          {parts.map((x) => (
            <li key={x.id}>
              <i className={`legend-dot legend-dot--${x.tone}`} />
              <span>
                <b>{pct(x.f)}</b>
                <small>{x.label}</small>
              </span>
              <em>{fmtH0(x.v)}</em>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const ORDER: PresenceState[] = ["working", "meeting", "break", "offline", "leave"];
function TeamActivity() {
  useData();
  const list = teamPeople()
    .slice()
    .sort((a, b) => ORDER.indexOf(S.presence[a.id].s) - ORDER.indexOf(S.presence[b.id].s) || todayMins(b.id) - todayMins(a.id))
    .slice(0, 6);
  const busy = teamPeople().filter((p) => ["working", "meeting"].includes(S.presence[p.id].s)).length;
  return (
    <section className="card dteam" aria-labelledby="dt-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="dt-t">Aktivitas tim</h2>
          <p>
            {busy} dari {teamPeople().length} sedang bekerja
          </p>
        </div>
        <a className="vall" href={href("attendance", "today")}>
          Lihat semua
        </a>
      </div>
      <ul className="mini dteam__list">
        {list.map((p) => {
          const st = S.presence[p.id].s;
          return (
            <li key={p.id}>
              <Avatar name={p.name} photo={p.photo} />
              <a className="cell__text" href={href("employees", "directory", p.id)}>
                <b>{p.name}</b>
                <small>{p.role}</small>
              </a>
              <span className="dteam__time">
                <i className={`sdot sdot--${st}`} />
                <LiveMins id={p.id} format={fmtMins} />
              </span>
              <Pill tone={PRESENCE[st].tone} dot={false}>
                {PRESENCE[st].label}
              </Pill>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Attendance() {
  useData();
  const [wk, setWk] = useState("this");
  const first = dayIndex(THIS_WEEK) - (wk === "last" ? 7 : 0);
  const days = [0, 1, 2, 3, 4].map((i) => {
    const d = first + i;
    const t = THIS_WEEK + (i - (wk === "last" ? 7 : 0)) * DAY;
    const future = d > 119;
    const hol = !future && S.people.every((p) => ["H", "-", "W"].includes(mark(p.id, d)));
    return { d, t, future, hol, v: future || hol ? 0 : attendanceRate(d) };
  });
  const ref = useRef<HTMLDivElement>(null);
  const heights = useRef<number[] | null>(null);
  useLayoutEffect(() => {
    const fills = ref.current ? qsa(ref.current, ".wbars__fill") : [];
    const hs = fills.map((f) => f.offsetHeight || 1);
    if (heights.current) {
      if (!reduced()) fills.forEach((f, i) => gsap.fromTo(f, { scaleY: (heights.current![i] ?? hs[i]) / hs[i] }, { scaleY: 1, duration: 0.7, ease: "expo.out", clearProps: "transform" }));
    } else whenSeen(ref.current, () => gsap.fromTo(fills, { scaleY: 0 }, { scaleY: 1, duration: dur(0.95), ease: "expo.out", stagger: dur(0.07), delay: dur(0.2), clearProps: "transform" }));
    heights.current = hs;
  }, [wk]);
  const wd = (t: number) => new Date(t).toLocaleDateString("id-ID", { weekday: "short" });
  return (
    <section className="card datt" aria-labelledby="da-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="da-t">Kehadiran</h2>
        </div>
        <Seg
          label="Minggu"
          value={wk}
          onChange={setWk}
          options={[
            { id: "this", label: "Minggu ini" },
            { id: "last", label: "Minggu lalu" },
          ]}
        />
      </div>
      <div className="wbars" ref={ref} role="img" aria-label={`Kehadiran: ${days.map((x) => `${wd(x.t)} ${x.future ? "mendatang" : x.hol ? "libur" : pct(x.v)}`).join(", ")}`}>
        {days.map((x) => (
          <div key={x.d} className={`wbars__col${x.future ? " is-future" : ""}${x.hol ? " is-hol" : ""}`}>
            <b className="wbars__pct">{x.future ? "—" : x.hol ? "Libur" : pct(x.v)}</b>
            <span className="wbars__track">
              <i className="wbars__fill" style={{ height: `${Math.max(4, x.v * 100)}%` }} />
            </span>
            <small>
              {wd(x.t)}
              <span>{new Date(x.t).getDate()}</span>
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}

function Distribution() {
  useData();
  const all = byProject();
  const total = all.reduce((s, x) => s + x.h, 0) || 1;
  const rows = [
    ...all.slice(0, 5).map((x) => ({ id: x.project.id, label: x.project.name, hue: x.project.hue, h: x.h })),
    { id: "other", label: "Proyek lainnya", hue: "slate", h: all.slice(5).reduce((s, x) => s + x.h, 0) },
  ];
  const max = niceScale(Math.max(...rows.map((x) => x.h)), 4).max;
  const ref = useRef<HTMLUListElement>(null);
  const sig = rows.map((x) => Math.round(x.h)).join("|");
  const first = useRef(true);
  useLayoutEffect(() => {
    const fills = ref.current ? qsa(ref.current, ".ddist__fill") : [];
    const go = () => fills.forEach((f, i) => gsap.to(f, { scaleX: Number(f.dataset.f), duration: dur(0.95), delay: dur(first.current ? 0.25 + i * 0.06 : 0), ease: "expo.out" }));
    if (first.current) whenSeen(ref.current, go);
    else go();
    first.current = false;
  }, [sig]);
  return (
    <section className="card ddist" aria-labelledby="dd-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="dd-t">Distribusi waktu proyek</h2>
          <p>
            {fmtH0(total)} di {all.filter((x) => x.h > 0).length} proyek
          </p>
        </div>
        <Dots
          label="Opsi distribusi"
          items={[
            { label: "Semua proyek", icon: "folder", run: () => navigate("projects/all") },
            { label: "Anggaran", icon: "chartSq", run: () => navigate("projects/budgets") },
          ]}
        />
      </div>
      <ul className="ddist__list" ref={ref}>
        {rows.map((x) => (
          <li key={x.id}>
            <a className="ddist__name" href={x.id === "other" ? href("projects", "all") : href("projects", "all", x.id)}>
              {x.label}
            </a>
            <span className="ddist__track">
              <i className="ddist__fill" data-f={x.h / max} style={{ transform: "scaleX(0)" }} />
            </span>
            <b>{fmtH0(x.h)}</b>
            <small>{pct(x.h / total)}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LeaveCard() {
  useData();
  const list = [...S.leave.filter((l) => l.status === "pending"), ...S.leave.filter((l) => l.status === "approved" && l.to >= now() - DAY)].slice(0, 4);
  const review = (id: string, ok: boolean, el: HTMLElement) => {
    bump(el);
    const undo = reviewLeave(id, ok);
    toast(`${person(S.leave.find((l) => l.id === id)!.person)!.name.split(" ")[0]}: cuti ${ok ? "disetujui" : "ditolak"}`, { undo: undo ?? undefined });
  };
  return (
    <section className="card dleave" aria-labelledby="dl-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="dl-t">Pengajuan cuti</h2>
        </div>
        <a className="vall" href={href("leave", "requests")}>
          Lihat semua
        </a>
      </div>
      <ul className="mini">
        {list.map((l) => {
          const p = person(l.person)!;
          return (
            <li key={l.id}>
              <Avatar name={p.name} photo={p.photo} />
              <span className="cell__text">
                <b>{p.name}</b>
                <small>{p.role}</small>
              </span>
              <span className="cell__text dleave__what">
                <b>Cuti {l.kind.toLowerCase()}</b>
                <small>
                  {fmtDate(l.from)}
                  {l.to > l.from + DAY / 2 ? ` – ${fmtDate(l.to)}` : ""} · {leaveDays(l)} hr
                </small>
              </span>
              {l.status === "pending" ? (
                <span className="dleave__act">
                  <button type="button" className="ibtn ibtn--sm" aria-label={`Approve ${p.name}’s leave`} onClick={(e) => review(l.id, true, e.currentTarget)}>
                    <Icon name="check" />
                  </button>
                  <button type="button" className="ibtn ibtn--sm" aria-label={`Decline ${p.name}’s leave`} onClick={(e) => review(l.id, false, e.currentTarget)}>
                    <Icon name="close" />
                  </button>
                </span>
              ) : (
                <Pill tone="good" dot={false}>
                  Disetujui
                </Pill>
              )}
            </li>
          );
        })}
        {!list.length && <li className="mini__more muted">Tidak ada pengajuan menunggu.</li>}
      </ul>
    </section>
  );
}

function Recent() {
  useData();
  const list = S.entries
    .filter((e) => teamPeople().some((p) => p.id === e.person))
    .slice()
    .sort((a, b) => b.start + b.mins * 6e4 - (a.start + a.mins * 6e4))
    .slice(0, 5);
  return (
    <section className="card card--flush drecent" aria-labelledby="dr-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="dr-t">Catatan waktu terbaru</h2>
        </div>
        <a className="vall" href={href("time", "timesheets")}>
          Lihat semua
        </a>
      </div>
      <div className="table-wrap">
        <table className="table table--cards">
          <thead>
            <tr>
              <th>Karyawan</th>
              <th>Proyek / tugas</th>
              <th data-hide-phone>Tanggal</th>
              <th className="r">Durasi</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => {
              const p = person(e.person)!;
              const pr = project(e.project)!;
              return (
                <tr key={e.id}>
                  <td>
                    <span className="cell">
                      <Avatar name={p.name} photo={p.photo} size="sm" />
                      <span className="cell__text">
                        <b>{p.name}</b>
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className="cell__text">
                      <b>{pr.name.split(" ").slice(0, 2).join(" ")}</b>
                      <small>{e.task}</small>
                    </span>
                  </td>
                  <td data-hide-phone className="muted">
                    {fmtDate(e.start)}
                  </td>
                  <td className="r">
                    <b>{fmtMins(e.mins)}</b>
                  </td>
                  <td>
                    <Pill tone={ENTRY_TONE[e.status]} dot={false}>
                      {stLabel(e.status)}
                    </Pill>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Upcoming() {
  useData();
  const [held, setHeld] = useState<string[]>([]);
  const open = openTasks().filter((t) => teamPeople().some((p) => p.id === t.assignee) || held.includes(t.id));
  const list = [...open.slice(0, 5), ...S.tasks.filter((t) => held.includes(t.id) && !open.slice(0, 5).includes(t))].slice(0, 6);
  const ul = useRef<HTMLUListElement>(null);
  const done = (id: string, el: HTMLElement) => {
    bump(el);
    const li = el.closest("li");
    const undo = toggleTask(id);
    setHeld((h) => [...h, id]);
    if (li && !reduced()) gsap.fromTo(li.querySelector(".dtask__strike"), { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power3.inOut" });
    gsap.delayedCall(dur(1.1), () => {
      const state = ul.current ? Flip.getState(ul.current.children) : null;
      flushSync(() => setHeld((h) => h.filter((x) => x !== id)));
      if (state && !reduced()) Flip.from(state, { duration: 0.55, ease: "expo.out", onEnter: (els) => gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.4 }) });
    });
    toast(`“${S.tasks.find((t) => t.id === id)!.title}” selesai`, {
      undo: undo
        ? () => {
            undo();
            setHeld((h) => h.filter((x) => x !== id));
          }
        : undefined,
    });
  };
  return (
    <section className="card card--flush dtasks" aria-labelledby="dk-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="dk-t">Tugas mendatang</h2>
        </div>
        <a className="vall" href={href("tasks", "list")}>
          Lihat semua
        </a>
      </div>
      <ul className="dtasks__list" ref={ul}>
        {list.map((t) => {
          const isDone = t.status === "done";
          const pr = project(t.project)!;
          const late = !isDone && t.due < now();
          return (
            <li key={t.id} className={isDone ? "is-done" : ""} data-flip-id={t.id}>
              <button type="button" className="checkbox" role="checkbox" aria-checked={isDone} aria-label={`Tandai “${t.title}” selesai`} onClick={(e) => !isDone && done(t.id, e.currentTarget)}>
                <Icon name="check" />
              </button>
              <span className="cell__text dtask__title">
                <b>
                  {t.title}
                  <i className="dtask__strike" />
                </b>
                <small>{pr.name}</small>
              </span>
              <small className={`dtask__due${late ? " bad" : ""}`}>{late ? "Terlambat" : fmtDate(t.due)}</small>
              <span className={`prio prio--${t.priority}`}>{prioLabel(t.priority)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function Dashboard(_: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  const r = range();
  const prev = previous(r);
  const tracked = trackedHours(r);
  const active = activePeople(r).length;
  const activePrev = activePeople(prev).length;
  const done = doneIn(r).length;
  const donePrev = doneIn(prev).length;
  const onTime = onTimeRate(r);
  const onTimePrev = onTimeRate(prev);
  const busy = teamPeople().filter((p) => ["working", "meeting"].includes(S.presence[p.id].s)).length;
  usePlay(ref, (root) => {
    revealCards(qsa(root, ".dkpi, .card, .slab"));
    fadeIn(qsa(root, ".mini li, .dtasks__list li, tbody tr, .ddist__list li, .dprod__legend li"), { delay: 0.3 });
  });
  const first = person(S.me)!.name.split(" ")[0];
  return (
    <div className="page dash" ref={ref}>
      <header className="phead dash__head">
        <div className="phead__text">
          <h1 data-text={`${greeting()}, ${first}`}>
            {greeting()}, {first}
          </h1>
          <p>
            {fmtDayLong(now())} · {busy} orang sedang mencatat waktu · {S.view.team === "all" ? "semua tim" : S.view.team}
          </p>
        </div>
        <div className="phead__actions">
          <button type="button" className="btn" onClick={() => openRequestLeave()}>
            <Icon name="umbrella" />
            Ajukan cuti
          </button>
          <button type="button" className="btn btn--primary magnetic" onClick={() => openLogTime()}>
            <Icon name="clock" />
            Catat waktu
          </button>
        </div>
      </header>
      <div className="g4 dash__kpis">
        <Kpi icon="clock" label="Total jam tercatat" value={tracked} format={fmtH0} delta={change(tracked, trackedHours(prev))} sub={`vs ${r.days.length} hari sebelumnya`} to={href("reports", "hours")} />
        <Kpi icon="users" label="Karyawan aktif" value={active} format={(v) => num(v)} delta={change(active, activePrev)} sub={`dari ${teamPeople().length} total karyawan`} to={href("employees", "directory")} />
        <Kpi icon="clipCheck" label="Tugas selesai" value={done} format={(v) => num(v)} delta={change(done, donePrev)} sub={`dari ${done + openTasks().length} total tugas`} to={href("tasks", "board")} />
        <Kpi icon="target" label="Kehadiran tepat waktu" value={onTime * 100} format={(v) => `${v.toFixed(1).replace(".", ",")}%`} delta={onTime - onTimePrev} sub={`vs ${r.days.length} hari sebelumnya`} to={href("attendance", "calendar")} />
      </div>
      <div className="dash__hero">
        <Hero />
        <div className="dash__side">
          <MyTimer />
          <Productivity />
        </div>
      </div>
      <div className="dash__row3">
        <TeamActivity />
        <Attendance />
        <Distribution />
      </div>
      <div className="dash__row4">
        <LeaveCard />
        <Recent />
        <Upcoming />
      </div>
    </div>
  );
}

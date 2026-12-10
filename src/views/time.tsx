"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ViewProps } from ".";
import { deleteEntry, person, project, reviewWeek, S, startTimer, stopTimer, submitWeek, TEAMS, timerOf, todayMins, useData, waitingSheets } from "@/kit/data";
import { clock, fmtDate, fmtMins, num, stLabel } from "@/kit/format";
import { failed, openLogTime, openStartTimer } from "@/kit/forms";
import { Icon } from "@/kit/icon";
import { toast } from "@/kit/layers";
import { bump, dur, fadeIn, Flip, gsap, qsa, reduced, revealCards, whenSeen } from "@/kit/motion";
import { href, useQuery } from "@/kit/router";
import { DAY, sum, THIS_WEEK, TODAY, weekStart } from "@/kit/time";
import type { Entry } from "@/kit/types";
import { Avatar, CountUp, Empty, Field, invalid, LiveMins, PageHead, Pill, SubTabs, TabView, useNow, usePlay, type Errors } from "@/kit/ui";
import { ENTRY_TONE } from "./dashboard";

const cap = (s: string) => stLabel(s);
const wd = (t: number) => new Date(t).toLocaleDateString("id-ID", { weekday: "short" });
const weekLabel = (t: number) => `${fmtDate(t)} – ${fmtDate(t + 6 * DAY, true)}`;
const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};
const dayOf = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const hhmm = (t: number) => new Date(t).toLocaleTimeString("id-ID", { hour: "numeric", minute: "2-digit" });

function Timesheet() {
  useData();
  const [who, setWho] = useQuery("who", S.me);
  const [wkQ, setWk] = useQuery("wk", "0");
  const wk = Math.max(-8, Math.min(0, Number(wkQ) || 0));
  const start = addDays(THIS_WEEK, wk * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const p = person(who) ?? person(S.me)!;
  const t = useNow(3e4);
  const entries = S.entries.filter((e) => e.person === p.id && weekStart(e.start) === start).sort((a, b) => a.start - b.start);
  const tm = timerOf(p.id);
  const live = tm && weekStart(tm.since) === start ? { project: tm.project, day: dayOf(tm.since), mins: (t - tm.since) / 6e4 } : null;
  const rows = [...new Set([...S.projects.filter((x) => x.members.includes(p.id) && x.status === "active").map((x) => x.id), ...entries.map((e) => e.project), ...(live ? [live.project] : [])])];
  const cell = (pr: string, d: number) => sum(entries.filter((e) => e.project === pr && dayOf(e.start) === d).map((e) => e.mins)) + (live && live.project === pr && live.day === d ? live.mins : 0);
  const dayTotal = (d: number) => sum(rows.map((pr) => cell(pr, d)));
  const total = sum(days.map(dayTotal));
  const drafts = entries.filter((e) => e.status === "draft").length;
  const status = entries.length ? (drafts ? "draft" : entries.some((e) => e.status === "pending") ? "pending" : entries.some((e) => e.status === "rejected") ? "rejected" : "approved") : null;
  const remove = (e: Entry) => {
    const undo = deleteEntry(e.id);
    if (undo) toast(`${fmtMins(e.mins)} di ${e.task} dihapus`, { undo });
  };
  const grid = useRef<HTMLDivElement>(null);
  const key = `${p.id}:${start}`;
  const lastKey = useRef(key);
  useLayoutEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    if (!reduced() && grid.current) gsap.fromTo(grid.current.querySelectorAll(".ts__v"), { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.008, ease: "power3.out", clearProps: "transform,opacity" });
  }, [key]);
  return (
    <>
      <div className="toolbar ts__bar">
        <label className="ts__who">
          <span className="sr">Karyawan</span>
          <select className="select select--sm" value={p.id} onChange={(e) => setWho(e.target.value)}>
            {S.people.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <div className="ts__week" role="group" aria-label="Minggu">
          <button
            type="button"
            className="ibtn ibtn--sm"
            aria-label="Minggu sebelumnya"
            disabled={wk <= -8}
            onClick={(e) => {
              bump(e.currentTarget);
              setWk(String(wk - 1));
            }}
          >
            <Icon name="chevL" />
          </button>
          <b>{wk === 0 ? "Minggu ini" : wk === -1 ? "Minggu lalu" : weekLabel(start)}</b>
          <button
            type="button"
            className="ibtn ibtn--sm"
            aria-label="Minggu berikutnya"
            disabled={wk >= 0}
            onClick={(e) => {
              bump(e.currentTarget);
              setWk(String(wk + 1));
            }}
          >
            <Icon name="chevR" />
          </button>
        </div>
        <span className="muted ts__range">{weekLabel(start)}</span>
        <span className="toolbar__end ts__status">
          {status && (
            <Pill tone={ENTRY_TONE[status]} dot={false}>
              {status === "draft" ? `${drafts} catatan draf` : cap(status)}
            </Pill>
          )}
          <button type="button" className="btn btn--sm" onClick={() => openLogTime({ person: p.id })}>
            <Icon name="plus" />
            Catat waktu
          </button>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            disabled={!drafts}
            onClick={(e) => {
              bump(e.currentTarget);
              const n = submitWeek(p.id, start);
              if (n) toast(`${n} catatan dikirim untuk disetujui`);
            }}
          >
            <Icon name="send" />
            Ajukan minggu ini
          </button>
        </span>
      </div>
      <section className="card card--flush ts" aria-label={`${p.name}’s timesheet`}>
        <div className="ts__head">
          <Avatar name={p.name} photo={p.photo} />
          <span className="cell__text">
            <b>{p.name}</b>
            <small>
              {p.role} · {p.capacity} jam/minggu
            </small>
          </span>
          <span className="ts__total">
            <small>Total minggu</small>
            <CountUp value={total / 60} format={(v) => `${v.toFixed(1).replace(".", ",")}j`} />
          </span>
        </div>
        <div className="ts__scroll">
          <div className="ts__grid" ref={grid} role="table" aria-label="Jam per proyek dan hari" style={{ "--cols": 7 } as React.CSSProperties}>
            <div className="ts__row ts__row--head" role="row">
              <span role="columnheader" className="ts__name">
                Proyek
              </span>
              {days.map((d) => (
                <span key={d} role="columnheader" className={`ts__day${d === TODAY ? " is-today" : ""}${[0, 6].includes(new Date(d).getDay()) ? " is-wkend" : ""}`}>
                  {wd(d)}
                  <b>{new Date(d).getDate()}</b>
                </span>
              ))}
              <span role="columnheader" className="ts__sum">
                Total
              </span>
            </div>
            {rows.map((id) => {
              const pr = project(id)!;
              const rowTotal = sum(days.map((d) => cell(id, d)));
              return (
                <div key={id} className="ts__row" role="row">
                  <span role="rowheader" className="ts__name">
                    <i className={`pmark pmark--${pr.hue}`} />
                    <span>{pr.name}</span>
                  </span>
                  {days.map((d) => {
                    const m = cell(id, d);
                    const future = d > TODAY;
                    return (
                      <span key={d} role="cell" className={`ts__c${d === TODAY ? " is-today" : ""}`}>
                        <button
                          type="button"
                          className={`ts__v${m ? " has" : ""}`}
                          disabled={future || pr.status !== "active"}
                          aria-label={`${pr.name}, ${fmtDate(d)}: ${m ? fmtMins(m) : "kosong"}. Catat waktu`}
                          onClick={() => openLogTime({ person: p.id, project: id, day: d })}
                        >
                          {m ? (m / 60).toFixed(1) : future ? "" : "–"}
                        </button>
                      </span>
                    );
                  })}
                  <span role="cell" className="ts__sum">
                    <b>{(rowTotal / 60).toFixed(1)}</b>
                  </span>
                </div>
              );
            })}
            <div className="ts__row ts__row--foot" role="row">
              <span role="rowheader" className="ts__name">
                Total
              </span>
              {days.map((d) => (
                <span key={d} role="cell" className={`ts__c${d === TODAY ? " is-today" : ""}`}>
                  <b className="ts__v">{(dayTotal(d) / 60).toFixed(1)}</b>
                </span>
              ))}
              <span role="cell" className="ts__sum">
                <b>{(total / 60).toFixed(1)}</b>
              </span>
            </div>
          </div>
        </div>
      </section>
      <section className="card card--flush" aria-labelledby="ts-e">
        <div className="chead">
          <div className="chead__text">
            <h2 id="ts-e">Catatan minggu ini</h2>
            <p>
              {entries.length} catatan · {fmtMins(sum(entries.map((e) => e.mins)))}
            </p>
          </div>
        </div>
        {entries.length ? (
          <div className="table-wrap">
            <table className="table table--cards ts__entries">
              <thead>
                <tr>
                  <th>Hari</th>
                  <th>Proyek / tugas</th>
                  <th data-hide-phone>Mulai</th>
                  <th className="r">Durasi</th>
                  <th>Status</th>
                  <th>
                    <span className="sr">Hapus</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries
                  .slice()
                  .reverse()
                  .map((e) => {
                    const pr = project(e.project)!;
                    return (
                      <tr key={e.id}>
                        <td className="muted">
                          {wd(e.start)} {new Date(e.start).getDate()}
                        </td>
                        <td>
                          <span className="cell">
                            <i className={`pmark pmark--${pr.hue}`} />
                            <span className="cell__text">
                              <b>{e.task}</b>
                              <small>
                                {pr.name}
                                {e.billable ? "" : " · tidak ditagihkan"}
                              </small>
                            </span>
                          </span>
                        </td>
                        <td data-hide-phone className="muted">
                          {hhmm(e.start)}
                        </td>
                        <td className="r">
                          <b>{fmtMins(e.mins)}</b>
                        </td>
                        <td>
                          <Pill tone={ENTRY_TONE[e.status]} dot={false}>
                            {cap(e.status)}
                          </Pill>
                        </td>
                        <td className="r">
                          {e.status !== "approved" && (
                            <button
                              type="button"
                              className="ibtn ibtn--sm ibtn--flat"
                              aria-label={`Delete ${e.task}, ${fmtMins(e.mins)}`}
                              onClick={(ev) => {
                                bump(ev.currentTarget);
                                remove(e);
                              }}
                            >
                              <Icon name="trash" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon="clock" title="Belum ada catatan minggu ini" body={`${p.name.split(" ")[0]} belum punya catatan untuk ${weekLabel(start)}.`}>
            <button type="button" className="btn btn--sm" onClick={() => openLogTime({ person: p.id })}>
              <Icon name="plus" />
              Catat waktu
            </button>
          </Empty>
        )}
      </section>
    </>
  );
}

function DayMeter({ id }: { id: string }) {
  useNow(3e4);
  const max = (person(id)!.capacity / 5) * 60;
  const m = todayMins(id);
  return (
    <span className="mytimer__meter" role="meter" aria-label="Hari ini dibanding jam kerja Anda" aria-valuenow={Math.round(m)} aria-valuemin={0} aria-valuemax={max}>
      <i style={{ transform: `scaleX(${Math.min(1, m / max)})` }} />
    </span>
  );
}
function Elapsed({ since }: { since: number }) {
  return <>{clock(useNow(1e3) - since)}</>;
}
const D0 = 480;
const D1 = 1140;
function YourDay() {
  useData();
  const t = useNow(3e4);
  const me = S.me;
  const tm = timerOf(me);
  const blocks = [
    ...S.entries.filter((e) => e.person === me && e.start >= TODAY).map((e) => ({ id: e.id, project: e.project, task: e.task, start: e.start, mins: e.mins, live: false })),
    ...(tm && tm.since >= TODAY ? [{ id: "live", project: tm.project, task: tm.task, start: tm.since, mins: (t - tm.since) / 6e4, live: true }] : []),
  ];
  const pos = (start: number, mins: number) => {
    const m = (start - TODAY) / 6e4;
    const a = Math.max(0, (m - D0) / (D1 - D0));
    const b = Math.min(1, (m + mins - D0) / (D1 - D0));
    return { left: `${a * 100}%`, width: `${Math.max(0.4, (b - a) * 100)}%` };
  };
  const nowM = (t - TODAY) / 6e4;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const els = ref.current ? qsa(ref.current, ".strip__b") : [];
    whenSeen(ref.current, () => gsap.fromTo(els, { scaleX: 0 }, { scaleX: 1, duration: dur(0.9), ease: "expo.out", stagger: dur(0.08), delay: dur(0.25), clearProps: "transform" }));
  }, []);
  const total = sum(blocks.map((b) => b.mins));
  return (
    <section className="card tstrip" aria-labelledby="tt-d">
      <div className="chead">
        <div className="chead__text">
          <h2 id="tt-d">Hari Anda</h2>
          <p>
            {fmtMins(total)} tercatat · {blocks.length} blok
          </p>
        </div>
        <button type="button" className="btn btn--sm" onClick={() => openLogTime()}>
          <Icon name="plus" />
          Tambah blok
        </button>
      </div>
      <div className="strip" ref={ref}>
        <div className="strip__hours" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} style={{ left: `${((i * 60) / (D1 - D0)) * 100}%` }}>
              {8 + i}:00
            </span>
          ))}
        </div>
        <div className="strip__track">
          {blocks.map((b) => {
            const pr = project(b.project)!;
            return (
              <span key={b.id} className={`strip__b strip__b--${pr.hue}${b.live ? " is-live" : ""}`} style={pos(b.start, b.mins)} title={`${b.task} · ${pr.name} · ${fmtMins(b.mins)}`}>
                <b>{b.task}</b>
                <small>{fmtMins(b.mins)}</small>
              </span>
            );
          })}
          {nowM > D0 && nowM < D1 && <i className="strip__now" style={{ left: `${((nowM - D0) / (D1 - D0)) * 100}%` }} aria-hidden="true" />}
        </div>
      </div>
      <ul className="strip__legend">
        {blocks
          .slice()
          .reverse()
          .map((b) => {
            const pr = project(b.project)!;
            return (
              <li key={b.id}>
                <i className={`pmark pmark--${pr.hue}`} />
                <span className="cell__text">
                  <b>{b.task}</b>
                  <small>
                    {pr.name} · {hhmm(b.start)}
                  </small>
                </span>
                <b>{b.live ? <span className="good">Berjalan</span> : fmtMins(b.mins)}</b>
              </li>
            );
          })}
        {!blocks.length && <li className="muted">Belum ada yang tercatat hari ini.</li>}
      </ul>
    </section>
  );
}

function LiveTimer() {
  useData();
  const me = S.me;
  const tm = timerOf(me);
  const pr = project(tm?.project);
  const active = S.projects.filter((p) => p.status === "active");
  const [f, set] = useState({ project: active[0].id, task: "" });
  const [errs, setErrs] = useState<Errors>({});
  const recent = useMemo(
    () =>
      [
        ...new Set(
          S.entries
            .filter((e) => e.person === me)
            .sort((a, b) => b.start - a.start)
            .map((e) => `${e.project}|${e.task}`),
        ),
      ].slice(0, 5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me, S.entries.length],
  );
  const others = S.timers.filter((x) => x.person !== me).sort((a, b) => a.since - b.since);
  return (
    <>
      <div className="tm__top">
        <section className="slab tm__card" aria-label="Timer Anda">
          <div className="tm__state">
            <span className={`mytimer__live${tm ? " is-on" : ""}`}>
              <i />
              {tm ? "Sedang berjalan" : "Siap kapan pun Anda mulai"}
            </span>
            <span className="muted">
              <LiveMins id={me} format={fmtMins} /> hari ini
            </span>
          </div>
          {tm && pr ? (
            <>
              <span className="tm__clock">
                <Elapsed since={tm.since} />
              </span>
              <p className="tm__what">
                <i className={`pmark pmark--${pr.hue}`} />
                <b>{tm.task}</b>
                <span className="muted">· {pr.name}</span>
              </p>
              <p className="muted tm__since">
                Mulai pukul {hhmm(tm.since)} · dibulatkan ke {S.work.rounding} menit
              </p>
              <div className="mytimer__btns">
                <button
                  type="button"
                  className="btn magnetic"
                  onClick={(e) => {
                    bump(e.currentTarget);
                    const r = stopTimer(me);
                    if (r) toast(`${fmtMins(r.mins)} ditambahkan ke timesheet Anda`);
                  }}
                >
                  <Icon name="stop" />
                  Hentikan timer
                </button>
                <button type="button" className="btn btn--line" onClick={() => openStartTimer()}>
                  <Icon name="refresh" />
                  Ganti tugas
                </button>
              </div>
            </>
          ) : (
            <form
              className="tm__form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                const er = { "tt-t": f.task.trim().length >= 2 ? undefined : "Tulis apa yang Anda mulai." };
                setErrs(er);
                if (failed(e.currentTarget, er)) return;
                startTimer(me, f.project, f.task);
                toast(`Timer dimulai · ${f.task.trim()}`);
                set({ ...f, task: "" });
              }}
            >
              <span className="tm__clock is-idle">0:00:00</span>
              <div className="tm__fields">
                <Field id="tt-p" label="Proyek">
                  <select className="select" id="tt-p" value={f.project} onChange={(e) => set({ ...f, project: e.target.value })}>
                    {active.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="tt-t" label="Tugas" error={errs["tt-t"]}>
                  <input className="input" {...invalid(errs, "tt-t")} list="tt-tasks" value={f.task} onChange={(e) => set({ ...f, task: e.target.value })} placeholder="Apa yang sedang Anda kerjakan?" />
                </Field>
                <datalist id="tt-tasks">
                  {project(f.project)?.tasks.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
              <button type="submit" className="btn magnetic">
                <Icon name="play" />
                Mulai timer
              </button>
            </form>
          )}
          <div className="tm__foot">
            <span className="tm__goal">
              <span className="muted">Hari ini</span>
              <b>
                <LiveMins id={me} format={fmtMins} />
              </b>
              <span className="muted">dari {fmtMins((person(me)!.capacity / 5) * 60)}</span>
            </span>
            <DayMeter id={me} />
          </div>
        </section>
        <section className="card tm__quick" aria-labelledby="tt-q">
          <div className="chead">
            <div className="chead__text">
              <h2 id="tt-q">Mulai lagi</h2>
              <p>Tugas terakhir Anda, sekali ketuk untuk mulai</p>
            </div>
          </div>
          <div className="tm__chips">
            {recent.map((k) => {
              const [pid, task] = k.split("|");
              const p = project(pid)!;
              const on = tm?.project === pid && tm.task === task;
              return (
                <button
                  key={k}
                  type="button"
                  className="tm__chip"
                  aria-pressed={on}
                  disabled={on}
                  onClick={(e) => {
                    bump(e.currentTarget);
                    startTimer(me, pid, task);
                    toast(`Timer dimulai · ${task}`);
                  }}
                >
                  <i className={`pmark pmark--${p.hue}`} />
                  <span className="cell__text">
                    <b>{task}</b>
                    <small>{p.name}</small>
                  </span>
                  <Icon name={on ? "pulse" : "play"} />
                </button>
              );
            })}
            {!recent.length && <p className="muted">Tugas terakhir Anda akan muncul di sini.</p>}
          </div>
        </section>
      </div>
      <YourDay />
      <section className="card card--flush" aria-labelledby="tt-r">
        <div className="chead">
          <div className="chead__text">
            <h2 id="tt-r">Sedang berjalan</h2>
            <p>{others.length} rekan sedang menjalankan timer</p>
          </div>
          <a className="vall" href={href("attendance", "today")}>
            Siapa yang hadir
          </a>
        </div>
        {others.length ? (
          <ul className="mini tm__run">
            {others.map((x) => {
              const p = person(x.person)!;
              const pr = project(x.project)!;
              const st = S.presence[p.id]?.s;
              return (
                <li key={x.person}>
                  <Avatar name={p.name} photo={p.photo} />
                  <a className="cell__text" href={href("employees", "directory", p.id)}>
                    <b>{p.name}</b>
                    <small>{p.role}</small>
                  </a>
                  <span className="cell__text tm__task">
                    <b>{x.task}</b>
                    <small>
                      <i className={`pmark pmark--${pr.hue}`} /> {pr.name}
                    </small>
                  </span>
                  <span className="tm__el">
                    <i className={`sdot sdot--${st === "meeting" ? "meeting" : "working"}`} />
                    <Elapsed since={x.since} />
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty icon="timer" title="Tidak ada timer berjalan" body="Saat rekan memulai timer, akan muncul di sini." />
        )}
      </section>
    </>
  );
}

function Approvals() {
  useData();
  const [team, setTeam] = useQuery("team", "all");
  const [open, setOpen] = useState<string | null>(null);
  const shown = waitingSheets().filter((w) => team === "all" || person(w.person)?.team === team);
  const all = waitingSheets();
  const ul = useRef<HTMLUListElement>(null);
  const hours = sum(shown.map((w) => sum(w.entries.map((e) => e.mins)))) / 60;
  const decide = (pid: string, week: number, ok: boolean, li?: Element | null) => {
    const go = () => {
      const state = ul.current ? Flip.getState(ul.current.children) : null;
      let undo: (() => void) | null = null;
      flushSync(() => {
        undo = reviewWeek(pid, week, ok);
      });
      if (state && !reduced()) Flip.from(state, { duration: 0.55, ease: "expo.out" });
      toast(`${person(pid)!.name.split(" ")[0]}: minggu ${ok ? "disetujui" : "dikembalikan"}`, { undo: undo ?? undefined, warn: !ok });
    };
    if (li && !reduced()) gsap.to(li, { opacity: 0, x: ok ? 40 : -40, duration: 0.3, ease: "power2.in", onComplete: go });
    else go();
  };
  const approveAll = () => {
    const list = shown.map((w) => ({ p: w.person, w: w.week }));
    const undos = list.map((x) => reviewWeek(x.p, x.w, true)).filter(Boolean) as (() => void)[];
    toast(`${list.length} timesheet disetujui`, { undo: () => undos.forEach((u) => u()) });
  };
  return (
    <>
      <div className="statrow ap__stats">
        <div className="card stat">
          <small>
            <Icon name="clipCheck" size="sm" />
            Timesheet menunggu
          </small>
          <CountUp className="stat__v" value={shown.length} format={(v) => num(v)} />
        </div>
        <div className="card stat">
          <small>
            <Icon name="clock" size="sm" />
            Jam perlu disetujui
          </small>
          <CountUp className="stat__v" value={hours} format={(v) => `${v.toFixed(1).replace(".", ",")}j`} />
        </div>
        <div className="card stat">
          <small>
            <Icon name="calendar" size="sm" />
            Minggu terlama
          </small>
          <b className="stat__v">{shown.length ? fmtDate(Math.min(...shown.map((w) => w.week))) : "—"}</b>
        </div>
      </div>
      <div className="toolbar">
        <div className="chips chips--scroll" role="group" aria-label="Tim">
          {["all", ...TEAMS].map((t) => {
            const n = all.filter((w) => t === "all" || person(w.person)?.team === t).length;
            return (
              <button key={t} type="button" className="chip" aria-pressed={team === t} onClick={() => setTeam(t)}>
                {t === "all" ? "Semua tim" : t}
                <span className="badge">{n}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn--sm btn--primary toolbar__end"
          disabled={!shown.length}
          onClick={(e) => {
            bump(e.currentTarget);
            approveAll();
          }}
        >
          <Icon name="check" />
          Setujui semua ({shown.length})
        </button>
      </div>
      <section className="card card--flush" aria-label="Timesheet menunggu">
        {shown.length ? (
          <ul className="ap__list" ref={ul}>
            {shown.map((w) => {
              const p = person(w.person)!;
              const k = `${w.person}:${w.week}`;
              const mins = sum(w.entries.map((e) => e.mins));
              const isOpen = open === k;
              const perDay = Array.from({ length: 7 }, (_, i) => sum(w.entries.filter((e) => dayOf(e.start) === addDays(w.week, i)).map((e) => e.mins)));
              const max = Math.max(60, ...perDay);
              return (
                <li key={k} data-flip-id={k} className={`ap__row${isOpen ? " is-open" : ""}`}>
                  <div className="ap__main">
                    <Avatar name={p.name} photo={p.photo} />
                    <span className="cell__text">
                      <b>{p.name}</b>
                      <small>
                        {p.role} · {p.team}
                      </small>
                    </span>
                    <span className="cell__text ap__wk">
                      <b>Minggu {fmtDate(w.week)}</b>
                      <small>{w.entries.length} catatan</small>
                    </span>
                    <span className="ap__days" aria-hidden="true">
                      {perDay.map((m, i) => (
                        <i key={i} style={{ transform: `scaleY(${Math.max(0.06, m / max)})` }} />
                      ))}
                    </span>
                    <b className="ap__h">{fmtMins(mins)}</b>
                    <span className="ap__act">
                      <button type="button" className="ibtn ibtn--sm" aria-expanded={isOpen} aria-label={`${isOpen ? "Sembunyikan" : "Tampilkan"} catatan ${p.name}`} onClick={() => setOpen(isOpen ? null : k)}>
                        <Icon name={isOpen ? "up" : "down"} />
                      </button>
                      <button type="button" className="btn btn--sm" onClick={(e) => decide(w.person, w.week, false, e.currentTarget.closest("li"))}>
                        <Icon name="close" />
                        Tolak
                      </button>
                      <button type="button" className="btn btn--sm btn--primary" onClick={(e) => decide(w.person, w.week, true, e.currentTarget.closest("li"))}>
                        <Icon name="check" />
                        Setujui
                      </button>
                    </span>
                  </div>
                  {isOpen && (
                    <ul className="ap__entries">
                      {w.entries
                        .slice()
                        .sort((a, b) => a.start - b.start)
                        .map((e) => {
                          const pr = project(e.project)!;
                          return (
                            <li key={e.id}>
                              <span className="muted">
                                {wd(e.start)} {new Date(e.start).getDate()}
                              </span>
                              <span className="cell">
                                <i className={`pmark pmark--${pr.hue}`} />
                                <span className="cell__text">
                                  <b>{e.task}</b>
                                  <small>{pr.name}</small>
                                </span>
                              </span>
                              <b>{fmtMins(e.mins)}</b>
                            </li>
                          );
                        })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty icon="clipCheck" title={all.length ? `Tidak ada yang menunggu dari ${team}` : "Semua sudah beres"} body={all.length ? "Tim lain masih punya timesheet untuk disetujui." : "Semua timesheet yang diajukan sudah diputuskan."}>
            {all.length > 0 && (
              <button type="button" className="btn btn--sm" onClick={() => setTeam("all")}>
                Tampilkan semua tim
              </button>
            )}
          </Empty>
        )}
      </section>
    </>
  );
}

export default function TimeView({ sub }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  const waiting = waitingSheets().length;
  return (
    <div className="page time" ref={ref}>
      <PageHead title="Pelacakan waktu" sub={`Minggu ${fmtDate(THIS_WEEK)} · ${S.timers.length} timer berjalan · ${waiting} timesheet perlu disetujui`}>
        <button type="button" className="btn" onClick={() => openStartTimer()}>
          <Icon name="play" />
          Mulai timer
        </button>
        <button type="button" className="btn btn--primary magnetic" onClick={() => openLogTime()}>
          <Icon name="clock" />
          Catat waktu
        </button>
      </PageHead>
      <SubTabs page="time" sub={sub} counts={{ approvals: waiting }} />
      <TabView
        page="time"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".card, .slab"));
          fadeIn(qsa(root, "tbody tr, .mini li, .ap__row, .ts__row, .strip__legend li, .tm__chip"), { delay: 0.25 });
        }}
      >
        {sub === "timer" ? <LiveTimer /> : sub === "approvals" ? <Approvals /> : <Timesheet />}
      </TabView>
    </div>
  );
}

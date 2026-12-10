"use client";

import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ViewProps } from ".";
import { clockIn, MARK_LABEL, mark, person, S, setPresence, setShift, SHIFTS, TEAMS, teamPeople, timerOf, useData } from "@/kit/data";
import { fmtDayLong, fmtMins, hm, pct } from "@/kit/format";
import { Icon } from "@/kit/icon";
import { toast } from "@/kit/layers";
import { bump, dur, fadeIn, Flip, gsap, qsa, reduced, revealCards, whenSeen } from "@/kit/motion";
import { useQuery } from "@/kit/router";
import { DAY, dayIndex, now, THIS_WEEK, TODAY } from "@/kit/time";
import type { Person, PresenceState, ShiftId } from "@/kit/types";
import { Avatar, CountUp, Empty, LiveMins, PageHead, Pill, SearchInput, Seg, SubTabs, TabView, useNow, usePlay, type Tone } from "@/kit/ui";

const T = 119;
const MARK_TONE: Record<string, Tone> = { P: "good", L: "warn", R: "info", V: "accent", A: "bad", H: "plain", W: "plain", "-": "plain" };
const STATE: Record<PresenceState, string> = { working: "Bekerja", meeting: "Sedang rapat", break: "Istirahat", offline: "Offline", leave: "Cuti" };
const shiftOf = (p: Person) => SHIFTS.find((s) => s.id === p.shift) ?? SHIFTS[1];
const came = (m: string) => m === "P" || m === "L" || m === "R";
const nowMin = () => {
  const d = new Date(now());
  return d.getHours() * 60 + d.getMinutes();
};

function MyDay() {
  useData();
  const me = person(S.me)!;
  const m = mark(me.id, T);
  const st = S.presence[me.id].s;
  const inAt = S.checkIn[me.id]?.[T] ?? 0;
  const sh = shiftOf(me);
  const act = (el: HTMLElement, fn: () => void, msg: string) => {
    bump(el);
    fn();
    toast(msg);
  };
  return (
    <section className="card atme" aria-labelledby="am-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="am-t">Hari Anda</h2>
          <p>
            Shift {sh.name.toLowerCase()} · {hm(sh.start)}–{hm(sh.end)}
          </p>
        </div>
        <Pill tone={came(m) ? MARK_TONE[m] : "plain"} dot={false}>
          {came(m) ? MARK_LABEL[m] : "Belum absen masuk"}
        </Pill>
      </div>
      <div className="atme__row">
        <div className="atme__fig">
          <small>Absen masuk</small>
          <b>{came(m) && inAt ? hm(inAt) : "—"}</b>
        </div>
        <div className="atme__fig">
          <small>Tercatat hari ini</small>
          <b>
            <LiveMins id={me.id} format={fmtMins} />
          </b>
        </div>
        <div className="atme__fig">
          <small>Status</small>
          <b>
            <i className={`sdot sdot--${st}`} />
            {STATE[st]}
          </b>
        </div>
      </div>
      <div className="btnrow btnrow--x atme__btns">
        {!came(m) && (
          <button type="button" className="btn btn--primary magnetic" onClick={(e) => act(e.currentTarget, clockIn, "Absen masuk tercatat")}>
            <Icon name="login" />
            Absen masuk
          </button>
        )}
        {came(m) && st === "break" && (
          <button type="button" className="btn btn--primary" onClick={(e) => act(e.currentTarget, () => setPresence(me.id, "working"), "Kembali bekerja")}>
            <Icon name="play" />
            Kembali bekerja
          </button>
        )}
        {came(m) && st !== "break" && st !== "offline" && (
          <button type="button" className="btn" onClick={(e) => act(e.currentTarget, () => setPresence(me.id, "break"), timerOf(me.id) ? "Timer dihentikan · selamat beristirahat" : "Sedang istirahat")}>
            <Icon name="coffee" />
            Istirahat
          </button>
        )}
        {came(m) && st !== "offline" && (
          <button type="button" className="btn" onClick={(e) => act(e.currentTarget, () => setPresence(me.id, "offline"), "Absen pulang · sampai jumpa besok")}>
            <Icon name="logout" />
            Absen pulang
          </button>
        )}
        {came(m) && st === "offline" && (
          <button type="button" className="btn btn--primary" onClick={(e) => act(e.currentTarget, () => setPresence(me.id, "working"), "Kembali bekerja")}>
            <Icon name="login" />
            Absen masuk lagi
          </button>
        )}
      </div>
    </section>
  );
}

function span(p: Person) {
  if (!came(mark(p.id, T))) return null;
  const a = S.checkIn[p.id]?.[T] ?? 0;
  if (!a) return null;
  const st = S.presence[p.id].s;
  const sh = shiftOf(p);
  const since = S.presence[p.id].since;
  const end = st === "offline" ? (since > TODAY ? (since - TODAY) / 6e4 : Math.min(nowMin(), a + (sh.end - sh.start) * (p.capacity / 40))) : nowMin();
  return { a, b: Math.max(a + 15, end), live: st !== "offline" };
}
const A0 = 420;
const A1 = 1200;
const at = (m: number) => ((Math.max(A0, Math.min(A1, m)) - A0) / (A1 - A0)) * 100;

function WhoIn({ list }: { list: Person[] }) {
  useNow(6e4);
  const ref = useRef<HTMLDivElement>(null);
  const rows = list
    .map((p) => ({ p, s: span(p) }))
    .filter((x) => x.s)
    .sort((a, b) => a.s!.a - b.s!.a);
  useLayoutEffect(() => {
    const bars = ref.current ? qsa(ref.current, ".whoin__bar") : [];
    whenSeen(ref.current, () => gsap.fromTo(bars, { scaleX: 0 }, { scaleX: 1, duration: dur(1), ease: "expo.out", stagger: dur(0.025), delay: dur(0.2), clearProps: "transform" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows.map((x) => x.p.id).join(",")]);
  return (
    <section className="card whoin" aria-labelledby="wi-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="wi-t">Siapa yang hadir</h2>
          <p>Absen masuk sampai sekarang (atau absen pulang), 07.00 sampai 20.00</p>
        </div>
      </div>
      {rows.length ? (
        <div className="whoin__plot" ref={ref}>
          <div className="whoin__axis" aria-hidden="true">
            {[7, 9, 11, 13, 15, 17, 19].map((h) => (
              <span key={h} style={{ left: `${at(h * 60)}%` }}>
                {h}:00
              </span>
            ))}
          </div>
          {rows.map(({ p, s }) => (
            <div key={p.id} className="whoin__row">
              <span className="whoin__name">
                <Avatar name={p.name} photo={p.photo} size="sm" />
                {p.name.split(" ")[0]}
              </span>
              <span className="whoin__track">
                <i className="whoin__now" style={{ left: `${at(nowMin())}%` }} aria-hidden="true" />
                <i
                  className={`whoin__bar${s!.live ? " is-live" : ""}${mark(p.id, T) === "L" ? " is-late" : ""}`}
                  style={{ left: `${at(s!.a)}%`, width: `${Math.max(1.2, at(s!.b) - at(s!.a))}%` }}
                  title={`${p.name}: ${hm(s!.a)}–${s!.live ? "now" : hm(s!.b)}`}
                />
              </span>
            </div>
          ))}
        </div>
      ) : (
        <Empty icon="users" title="Belum ada yang hadir" body="Saat karyawan absen masuk, harinya mulai tampil di sini." />
      )}
    </section>
  );
}

const STATUS = [
  { id: "all", label: "Semua" },
  { id: "in", label: "Hadir" },
  { id: "late", label: "Terlambat" },
  { id: "out", label: "Keluar" },
];
function Today() {
  useData();
  const [team, setTeam] = useQuery("team", "all");
  const [st, setSt] = useQuery("st", "all");
  const [q, setQ] = useQuery("q", "");
  const all = teamPeople("all");
  const marks = all.map((p) => mark(p.id, T));
  const out = all.filter((p) => came(mark(p.id, T)) && S.presence[p.id].s === "offline").length;
  const stats: [string, number, string][] = [
    ["Tepat waktu", marks.filter((m) => m === "P").length, "good"],
    ["Terlambat", marks.filter((m) => m === "L").length, "warn"],
    ["Remote", marks.filter((m) => m === "R").length, "info"],
    ["Cuti", marks.filter((m) => m === "V").length, "accent"],
    ["Tidak hadir", marks.filter((m) => m === "A").length, "bad"],
    ["Sudah pulang", out, "plain"],
  ];
  const list = teamPeople(team)
    .filter((p) => {
      const m = mark(p.id, T);
      if (q && !`${p.name} ${p.role}`.toLowerCase().includes(q.toLowerCase())) return false;
      return st === "in" ? came(m) && S.presence[p.id].s !== "offline" : st === "late" ? m === "L" : st === "out" ? !came(m) || S.presence[p.id].s === "offline" : true;
    })
    .sort((a, b) => (S.checkIn[a.id]?.[T] || 9999) - (S.checkIn[b.id]?.[T] || 9999));
  return (
    <>
      <div className="atstats">
        {stats.map(([label, v, tone]) => (
          <div key={label} className={`card atstat atstat--${tone}`}>
            <small>
              <i className={`atstat__dot tone--${tone}`} />
              {label}
            </small>
            <CountUp className="atstat__v" value={v} format={(n) => String(Math.round(n))} />
          </div>
        ))}
      </div>
      <div className="attoday">
        <MyDay />
        <WhoIn list={teamPeople(team)} />
      </div>
      <section className="card card--flush">
        <div className="tablehead toolbar">
          <div className="chead__text">
            <h2 className="attitle">Papan absensi</h2>
            <p className="muted attsub">{fmtDayLong(TODAY)}</p>
          </div>
          <span className="toolbar__search tablehead__search">
            <SearchInput value={q} onChange={setQ} placeholder="Cari karyawan" />
          </span>
          <select className="select select--sm" aria-label="Tim" value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="all">Semua tim</option>
            {TEAMS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <Seg label="Status" value={st} onChange={setSt} options={STATUS} />
        </div>
        {list.length ? (
          <div className="table-wrap">
            <table className="table table--cards">
              <thead>
                <tr>
                  <th>Karyawan</th>
                  <th data-hide-phone>Shift</th>
                  <th>Jam masuk</th>
                  <th>Status</th>
                  <th data-hide-phone>Sekarang</th>
                  <th className="r">Hari ini</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const m = mark(p.id, T);
                  const sh = shiftOf(p);
                  const inAt = S.checkIn[p.id]?.[T] ?? 0;
                  const s = S.presence[p.id].s;
                  return (
                    <tr key={p.id}>
                      <td>
                        <span className="cell">
                          <Avatar name={p.name} photo={p.photo} size="sm" />
                          <span className="cell__text">
                            <b>{p.name}</b>
                            <small>{p.role}</small>
                          </span>
                        </span>
                      </td>
                      <td data-hide-phone className="muted">
                        {sh.name} · {hm(sh.start)}
                      </td>
                      <td>
                        <b>{came(m) && inAt ? hm(inAt) : "—"}</b>
                        {m === "L" && inAt ? <small className="warn"> +{inAt - sh.start}m</small> : null}
                      </td>
                      <td>
                        <Pill tone={MARK_TONE[m]} dot={false}>
                          {MARK_LABEL[m]}
                        </Pill>
                      </td>
                      <td data-hide-phone>
                        <span className="cell">
                          <i className={`sdot sdot--${s}`} />
                          {STATE[s]}
                        </span>
                      </td>
                      <td className="r">
                        <b>
                          <LiveMins id={p.id} format={fmtMins} />
                        </b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Tidak ada yang cocok" body="Coba tim, status, atau nama lain.">
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setQ("");
                setSt("all");
                setTeam("all");
              }}
            >
              Hapus filter
            </button>
          </Empty>
        )}
      </section>
    </>
  );
}

function Month() {
  useData();
  const [mq, setM] = useQuery("m", "0");
  const [team, setTeam] = useQuery("team", "all");
  const off = Math.min(0, Math.max(-3, Number(mq) || 0));
  const t0 = new Date(TODAY);
  const first = new Date(t0.getFullYear(), t0.getMonth() + off, 1);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: n }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1).getTime());
  const [read, setRead] = useState("");
  const ppl = teamPeople(team);
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!grid.current || reduced()) return;
    gsap.fromTo(qsa(grid.current, ".hm__cell"), { opacity: 0 }, { opacity: 1, duration: dur(0.35), ease: "sine.out", stagger: { each: dur(0.0016), from: "start" }, delay: dur(0.25), clearProps: "opacity" });
  }, [off, team]);
  const markOn = (id: string, t: number) => {
    const d = dayIndex(t);
    return d < 0 ? "?" : d > T ? "F" : mark(id, d);
  };
  return (
    <section className="card hm" aria-labelledby="hm-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="hm-t">{first.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</h2>
          <p>Setiap orang, setiap hari</p>
        </div>
        <select className="select select--sm" aria-label="Tim" value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="all">Semua tim</option>
          {TEAMS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <span className="btnrow">
          <button
            type="button"
            className="ibtn ibtn--sm"
            aria-label="Bulan sebelumnya"
            disabled={off <= -3}
            onClick={(e) => {
              bump(e.currentTarget);
              setM(String(off - 1));
            }}
          >
            <Icon name="chevL" />
          </button>
          <button
            type="button"
            className="ibtn ibtn--sm"
            aria-label="Bulan berikutnya"
            disabled={off >= 0}
            onClick={(e) => {
              bump(e.currentTarget);
              setM(String(off + 1));
            }}
          >
            <Icon name="chevR" />
          </button>
        </span>
      </div>
      <p className="hm__read" aria-live="polite">
        {read || "Arahkan kursor ke sebuah hari untuk melihat detailnya."}
      </p>
      {ppl.length ? (
        <div className="hm__scroll">
          <div className="hm__grid" ref={grid} style={{ "--n": n } as React.CSSProperties}>
            <span className="hm__corner" />
            {days.map((t) => (
              <span key={t} className={`hm__day${t === TODAY ? " is-today" : ""}`}>
                {new Date(t).getDate()}
                <small>{new Date(t).toLocaleDateString("id-ID", { weekday: "narrow" })}</small>
              </span>
            ))}
            <span className="hm__day hm__pcthead">Tepat waktu</span>
            {ppl.map((p) => {
              const ms = days.map((t) => markOn(p.id, t));
              const c = ms.filter(came).length;
              const ok = ms.filter((m) => m === "P" || m === "R").length;
              return (
                <Fragment key={p.id}>
                  <span className="hm__name">
                    <Avatar name={p.name} photo={p.photo} size="sm" />
                    <b>{p.name}</b>
                  </span>
                  {days.map((t, i) => {
                    const m = ms[i];
                    const inAt = S.checkIn[p.id]?.[dayIndex(t)] ?? 0;
                    const label = `${p.name} · ${new Date(t).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })} · ${m === "F" ? "Mendatang" : m === "?" ? "Tidak ada data" : MARK_LABEL[m]}${came(m) && inAt ? `, masuk pukul ${hm(inAt)}` : ""}`;
                    return <span key={t} className={`hm__cell hm__cell--${m === "-" || m === "?" ? "none" : m}`} aria-label={label} title={label} onPointerEnter={() => setRead(label)} />;
                  })}
                  <b className="hm__pct">{c ? pct(ok / c) : "—"}</b>
                </Fragment>
              );
            })}
          </div>
        </div>
      ) : (
        <Empty title="Tidak ada orang di tim ini" />
      )}
      <ul className="hm__legend">
        {["P", "L", "R", "V", "A", "H"].map((m) => (
          <li key={m}>
            <i className={`hm__cell hm__cell--${m}`} />
            {MARK_LABEL[m]}
          </li>
        ))}
        <li>
          <i className="hm__cell hm__cell--W" />
          Akhir pekan
        </li>
      </ul>
    </section>
  );
}

function Shifts() {
  useData();
  const [team, setTeam] = useQuery("team", "all");
  const ppl = teamPeople(team);
  const grid = useRef<HTMLDivElement>(null);
  const week = [0, 1, 2, 3, 4].map((i) => ({ t: THIS_WEEK + i * DAY, d: dayIndex(THIS_WEEK) + i }));
  const change = (p: Person, to: ShiftId) => {
    const state = grid.current ? Flip.getState(grid.current.querySelectorAll(`[data-p="${p.id}"] .roster__blk`)) : null;
    const was = p.shift;
    flushSync(() => setShift(p.id, to));
    if (state && !reduced()) Flip.from(state, { duration: 0.7, ease: "expo.out" });
    toast(`${p.name.split(" ")[0]} pindah ke shift ${SHIFTS.find((s) => s.id === to)!.name.toLowerCase()}`, { undo: () => setShift(p.id, was) });
  };
  return (
    <>
      <div className="shiftcards">
        {SHIFTS.map((s) => {
          const on = teamPeople("all").filter((p) => p.shift === s.id);
          return (
            <section key={s.id} className="card shiftcard" data-lift>
              <span className="shiftcard__ico">
                <Icon name="clock" />
              </span>
              <b className="shiftcard__name">{s.name}</b>
              <span className="shiftcard__time">
                {hm(s.start)} – {hm(s.end)}
              </span>
              <span className="shiftcard__bar">
                <i style={{ left: `${at(s.start)}%`, width: `${at(s.end) - at(s.start)}%` }} />
              </span>
              <span className="shiftcard__foot">
                <span className="avstack">
                  {on.slice(0, 4).map((p) => (
                    <Avatar key={p.id} name={p.name} photo={p.photo} size="sm" />
                  ))}
                </span>
                <small className="muted">{on.length} orang</small>
              </span>
            </section>
          );
        })}
      </div>
      <section className="card card--flush roster" aria-labelledby="ro-t">
        <div className="tablehead toolbar">
          <div className="chead__text">
            <h2 className="attitle" id="ro-t">
              Jadwal minggu ini
            </h2>
            <p className="muted attsub">Pilih shift dan seluruh minggu ikut berubah</p>
          </div>
          <select className="select select--sm toolbar__end" aria-label="Tim" value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="all">Semua tim</option>
            {TEAMS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        {ppl.length ? (
          <div className="roster__scroll">
            <div className="roster__grid" ref={grid}>
              <span className="roster__head">Karyawan</span>
              <span className="roster__head">Shift</span>
              {week.map((w) => (
                <span key={w.t} className={`roster__head${w.t === TODAY ? " is-today" : ""}`}>
                  {new Date(w.t).toLocaleDateString("id-ID", { weekday: "short", day: "numeric" })}
                </span>
              ))}
              {ppl.map((p) => {
                const sh = shiftOf(p);
                return (
                  <div key={p.id} className="roster__row" data-p={p.id}>
                    <span className="roster__name">
                      <Avatar name={p.name} photo={p.photo} size="sm" />
                      <span className="cell__text">
                        <b>{p.name}</b>
                        <small>{p.team}</small>
                      </span>
                    </span>
                    <select className="select select--sm" aria-label={`${p.name}’s shift`} value={p.shift} onChange={(e) => change(p, e.target.value as ShiftId)}>
                      {SHIFTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    {week.map((w) => {
                      const m =
                        w.d <= T
                          ? mark(p.id, w.d)
                          : S.leave.some((l) => l.person === p.id && l.status === "approved" && l.from <= w.t + DAY && l.to >= w.t)
                            ? "V"
                            : S.holidays.some((h) => h.t === w.t && !h.half)
                              ? "H"
                              : "F";
                      return (
                        <span key={w.t} className="roster__cell">
                          {m === "V" ? (
                            <span className="roster__tag">Cuti</span>
                          ) : m === "H" ? (
                            <span className="roster__tag is-hol">Libur</span>
                          ) : (
                            <i
                              className={`roster__blk${m === "L" ? " is-late" : ""}${m === "A" ? " is-abs" : ""}`}
                              data-flip-id={`${p.id}${w.t}`}
                              style={{ left: `${at(sh.start)}%`, width: `${at(sh.end) - at(sh.start)}%` }}
                              title={`${sh.name} · ${hm(sh.start)}–${hm(sh.end)}`}
                            />
                          )}
                        </span>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <Empty title="Tidak ada orang di tim ini" />
        )}
      </section>
    </>
  );
}

export default function AttendanceView({ sub }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  const all = teamPeople("all");
  const late = all.filter((p) => mark(p.id, T) === "L").length;
  return (
    <div className="page atpage" ref={ref}>
      <PageHead title="Kehadiran" sub={`${all.filter((p) => came(mark(p.id, T))).length} dari ${all.length} hadir hari ini · ${late} terlambat`} />
      <SubTabs page="attendance" sub={sub} />
      <TabView
        page="attendance"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".card"));
          fadeIn(qsa(root, "tbody tr, .whoin__row, .roster__row"));
        }}
      >
        {sub === "calendar" ? <Month /> : sub === "shifts" ? <Shifts /> : <Today />}
      </TabView>
    </div>
  );
}

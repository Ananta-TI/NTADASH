"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ViewProps } from ".";
import { MiniBars } from "@/kit/charts";
import { annualUsed, hoursOn, MARK_LABEL, mark, person, personHours, project, range, S, SHIFTS, TEAMS, timerOf, useData } from "@/kit/data";
import { fmtDate, fmtH0, fmtMins, hm, stLabel } from "@/kit/format";
import { openAddPerson } from "@/kit/forms";
import { Icon } from "@/kit/icon";
import { bump, fadeIn, Flip, gsap, qsa, reduced, revealCards } from "@/kit/motion";
import { href, navigate, useQuery, withSearch } from "@/kit/router";
import { dayIndex, dayT, isWeekend, sum, THIS_WEEK } from "@/kit/time";
import type { Person, PresenceState } from "@/kit/types";
import { Avatar, Empty, LiveMins, Meter, PageHead, Pill, SearchInput, Seg, SubTabs, TabView, useDrawerParam, usePlay } from "@/kit/ui";
import { PRESENCE } from "./dashboard";

const LEADS: Record<string, string> = { "Desain": "p-oliver", "Teknologi": "p-marco", "Produk": "p-yuna", "Pemasaran": "p-camila", "Operasional": "me" };
const presence = (id: string): PresenceState => S.presence[id]?.s ?? "offline";
const shiftOf = (p: Person) => SHIFTS.find((s) => s.id === p.shift) ?? SHIFTS[1];

function Profile({ p }: { p: Person }) {
  useData();
  const tm = timerOf(p.id);
  const sh = shiftOf(p);
  const mgr = person(p.manager);
  const d0 = dayIndex(THIS_WEEK);
  const week = [0, 1, 2, 3, 4].map((i) => (d0 + i <= 119 ? hoursOn(p.id, d0 + i) : 0));
  const last30 = Array.from({ length: 30 }, (_, i) => 90 + i);
  const used = annualUsed(p.id);
  const projs = S.projects.filter((x) => x.members.includes(p.id));
  const st = presence(p.id);
  return (
    <div className="edrawer">
      <div className="profhead">
        <Avatar name={p.name} photo={p.photo} size="xl" />
        <div>
          <b>{p.name}</b>
          <small className="muted">
            {p.role} · {p.team}
          </small>
          <div className="edrawer__pres">
            <Pill tone={PRESENCE[st].tone} dot={false}>
              {PRESENCE[st].label}
            </Pill>
            <span className="muted">{p.place}</span>
          </div>
        </div>
      </div>
      {tm && (
        <div className="edrawer__timer">
          <span className="sdot sdot--working" />
          <span className="cell__text">
            <b>{tm.task}</b>
            <small>{project(tm.project)?.name}</small>
          </span>
          <small className="muted">sejak {new Date(tm.since).toLocaleTimeString("id-ID", { hour: "numeric", minute: "2-digit" })}</small>
        </div>
      )}
      <dl className="facts">
        <div>
          <dt>Email</dt>
          <dd className="ellipsis">
            <a href={`mailto:${p.email}`}>{p.email}</a>
          </dd>
        </div>
        <div>
          <dt>Telepon</dt>
          <dd>{p.phone}</dd>
        </div>
        <div>
          <dt>Shift</dt>
          <dd>
            {sh.name} · {hm(sh.start)}–{hm(sh.end)}
          </dd>
        </div>
        <div>
          <dt>Atasan</dt>
          <dd>{mgr ? <a href={href("employees", "directory", mgr.id)}>{mgr.name}</a> : "—"}</dd>
        </div>
        <div>
          <dt>Bergabung</dt>
          <dd>{fmtDate(p.start, true)}</dd>
        </div>
        <div>
          <dt>Jam per minggu</dt>
          <dd>{p.capacity} jam</dd>
        </div>
      </dl>
      <section className="dsec">
        <h3>Minggu ini</h3>
        <div className="edrawer__week">
          <MiniBars values={week.map((h) => Math.max(0.05, h))} label={`Minggu ini: ${week.map((h) => fmtMins(h * 60)).join(", ")}`} />
          <div>
            <b>{fmtMins(sum(week) * 60)}</b>
            <small className="muted">
              dari {p.capacity} jam · hari ini <LiveMins id={p.id} format={fmtMins} />
            </small>
          </div>
        </div>
      </section>
      <section className="dsec">
        <h3>Kehadiran · 30 hari terakhir</h3>
        <div className="astrip" role="img" aria-label="Kehadiran, 30 hari terakhir">
          {last30.map((d) => {
            const m = mark(p.id, d);
            return <i key={d} className={`astrip__d astrip__d--${m}`} title={`${fmtDate(dayT(d))} · ${MARK_LABEL[m] ?? m}`} />;
          })}
        </div>
        <div className="astrip__key">
          {["P", "L", "R", "V", "A"].map((m) => (
            <span key={m}>
              <i className={`astrip__d astrip__d--${m}`} />
              {MARK_LABEL[m]}
            </span>
          ))}
        </div>
      </section>
      <section className="dsec">
        <h3>Sisa cuti</h3>
        <div className="edrawer__leave">
          <Meter value={used} max={22} label="Cuti tahunan terpakai" />
          <small className="muted">
            <b>{22 - used}</b> dari 22 hari cuti tahunan tersisa
          </small>
        </div>
      </section>
      {p.skills.length > 0 && (
        <section className="dsec">
          <h3>Keahlian</h3>
          <div className="chips">
            {p.skills.map((s) => (
              <span key={s} className="pill pill--plain">
                {s}
              </span>
            ))}
          </div>
        </section>
      )}
      <section className="dsec">
        <h3>Proyek</h3>
        {projs.length ? (
          <ul className="mini">
            {projs.map((x) => (
              <li key={x.id}>
                <i className={`pmark pmark--${x.hue}`} />
                <a className="cell__text" href={href("projects", "all", x.id)}>
                  <b>{x.name}</b>
                  <small>{stLabel(x.status)}</small>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Belum ada proyek.</p>
        )}
      </section>
    </div>
  );
}

function Directory({ id }: { id?: string }) {
  useData();
  const [view, setView] = useQuery("view", "grid");
  const [q, setQ] = useQuery("q", "");
  const [team, setTeam] = useQuery("team", "all");
  const [sort, setSort] = useQuery("sort", "name");
  const r = range();
  useDrawerParam(id, "employees/directory", (pid) => {
    const p = person(pid);
    return p ? { title: p.name, sub: `${p.role} · ${p.team}`, body: () => <Profile p={p} /> } : null;
  });
  const needle = q.trim().toLowerCase();
  const list = S.people
    .filter((p) => (team === "all" || p.team === team) && (!needle || [p.name, p.role, p.team, ...p.skills].some((s) => s.toLowerCase().includes(needle))))
    .sort((a, b) =>
      sort === "hours" ? personHours(b.id, r) - personHours(a.id, r) : sort === "team" ? a.team.localeCompare(b.team) || a.name.localeCompare(b.name) : sort === "start" ? a.start - b.start : a.name.localeCompare(b.name),
    );
  const open = (pid: string) => navigate(withSearch(`employees/directory/${pid}`));
  return (
    <>
      <div className="toolbar">
        <div className="toolbar__search">
          <SearchInput value={q} onChange={setQ} placeholder="Cari nama, jabatan, atau keahlian" />
        </div>
        <select className="select select--sm" aria-label="Tim" value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="all">Semua tim</option>
          {TEAMS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select className="select select--sm" aria-label="Urutkan" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">Nama</option>
          <option value="hours">Jam terbanyak</option>
          <option value="team">Tim</option>
          <option value="start">Paling lama</option>
        </select>
        <Seg
          label="Tata letak"
          value={view}
          onChange={setView}
          className="toolbar__end"
          options={[
            { id: "grid", label: "", icon: "grid", title: "Kartu" },
            { id: "list", label: "", icon: "list", title: "Daftar" },
          ]}
        />
      </div>
      {list.length ? (
        view === "grid" ? (
          <div className="egrid">
            {list.map((p) => {
              const st = presence(p.id);
              return (
                <button key={p.id} type="button" className="card ecard" data-lift onClick={() => open(p.id)} aria-label={`${p.name}, ${p.role}`}>
                  <span className="ecard__top">
                    <Avatar name={p.name} photo={p.photo} size="lg" />
                    <Pill tone={PRESENCE[st].tone} dot={false}>
                      {PRESENCE[st].label}
                    </Pill>
                  </span>
                  <b className="ecard__name">{p.name}</b>
                  <small className="muted">{p.role}</small>
                  <span className="ecard__meta">
                    <span>{p.team}</span>
                    <span>{p.place}</span>
                  </span>
                  <span className="ecard__foot">
                    <span className="muted">Hari ini</span>
                    <b>
                      <i className={`sdot sdot--${st}`} />
                      <LiveMins id={p.id} format={fmtMins} />
                    </b>
                    <span className="muted">{fmtH0(personHours(p.id, r))} dalam rentang</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <section className="card card--flush">
            <div className="table-wrap">
              <table className="table table--cards">
                <thead>
                  <tr>
                    <th>Karyawan</th>
                    <th>Tim</th>
                    <th data-hide-phone>Shift</th>
                    <th data-hide-phone>Lokasi kerja</th>
                    <th>Status</th>
                    <th className="r">Hari ini</th>
                    <th className="r" data-hide-phone>
                      Dalam rentang
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((p) => {
                    const st = presence(p.id);
                    return (
                      <tr key={p.id} className="is-click" tabIndex={0} onClick={() => open(p.id)} onKeyDown={(e) => e.key === "Enter" && open(p.id)}>
                        <td>
                          <span className="cell">
                            <Avatar name={p.name} photo={p.photo} />
                            <span className="cell__text">
                              <b>{p.name}</b>
                              <small>{p.role}</small>
                            </span>
                          </span>
                        </td>
                        <td>{p.team}</td>
                        <td data-hide-phone>{shiftOf(p).name}</td>
                        <td data-hide-phone>{p.place}</td>
                        <td>
                          <Pill tone={PRESENCE[st].tone} dot={false}>
                            {PRESENCE[st].label}
                          </Pill>
                        </td>
                        <td className="r">
                          <b>
                            <LiveMins id={p.id} format={fmtMins} />
                          </b>
                        </td>
                        <td className="r" data-hide-phone>
                          {fmtH0(personHours(p.id, r))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )
      ) : (
        <section className="card">
          <Empty title="Tidak ada yang cocok" body="Coba nama lain, atau tampilkan semua tim.">
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setQ("");
                setTeam("all");
              }}
            >
              Hapus filter
            </button>
          </Empty>
        </section>
      )}
    </>
  );
}

function Teams() {
  useData();
  const r = range();
  const workdays = r.days.filter((d) => !isWeekend(dayT(d))).length;
  return (
    <div className="eteams">
      {TEAMS.map((team) => {
        const ppl = S.people.filter((p) => p.team === team);
        const lead = person(LEADS[team])!;
        const busy = ppl.filter((p) => ["working", "meeting"].includes(presence(p.id))).length;
        const h = sum(ppl.map((p) => personHours(p.id, r)));
        const cap = sum(ppl.map((p) => (p.capacity / 5) * workdays));
        const by = new Map<string, number>();
        S.entries.filter((e) => ppl.some((p) => p.id === e.person)).forEach((e) => by.set(e.project, (by.get(e.project) ?? 0) + e.mins));
        const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
        const load = cap ? h / cap : 0;
        return (
          <a key={team} className="card eteam" href={href("employees", "directory") + `?team=${encodeURIComponent(team)}`} data-lift>
            <span className="eteam__head">
              <b>{team}</b>
              <span className="muted">{ppl.length} orang</span>
            </span>
            <span className="cell">
              <Avatar name={lead.name} photo={lead.photo} />
              <span className="cell__text">
                <b>{lead.name}</b>
                <small>Memimpin tim {team.toLowerCase()}</small>
              </span>
            </span>
            <span className="avstack" aria-label={`${ppl.length} anggota`}>
              {ppl.slice(0, 7).map((p) => (
                <Avatar key={p.id} name={p.name} photo={p.photo} size="sm" />
              ))}
              {ppl.length > 7 && <span className="avstack__more">+{ppl.length - 7}</span>}
            </span>
            <span className="eteam__now">
              <i className={`sdot sdot--${busy ? "working" : "offline"}`} />
              {busy} sedang bekerja
            </span>
            <span className="eteam__cap">
              <span>
                <b>{fmtH0(h)}</b>
                <small className="muted"> dari kapasitas {fmtH0(cap)}</small>
              </span>
              <b>{Math.round(load * 100)}%</b>
            </span>
            <Meter value={h} max={cap} tone={load > 1 ? "bad" : load > 0.95 ? "warn" : undefined} label={`Jam ${team} dibanding kapasitas`} />
            <span className="eteam__projs">
              {top.length ? (
                top.map(([pid, mins]) => {
                  const pr = project(pid)!;
                  return (
                    <span key={pid}>
                      <i className={`pmark pmark--${pr.hue}`} />
                      {pr.name}
                      <small className="muted">{fmtMins(mins)}</small>
                    </span>
                  );
                })
              ) : (
                <small className="muted">Tidak ada waktu tercatat dalam dua minggu terakhir</small>
              )}
            </span>
          </a>
        );
      })}
    </div>
  );
}

function OrgNode({ p, open, toggle }: { p: Person; open: Set<string>; toggle: (id: string, el: HTMLElement) => void }) {
  const reports = S.people.filter((x) => x.manager === p.id);
  const isOpen = open.has(p.id);
  const st = presence(p.id);
  return (
    <li className="org__li">
      <div className="org__node" data-flip-id={`n-${p.id}`}>
        <a className="org__card" href={href("employees", "directory", p.id)}>
          <span className="org__av">
            <Avatar name={p.name} photo={p.photo} />
            <i className={`sdot sdot--${st}`} title={PRESENCE[st].label} />
          </span>
          <span className="cell__text">
            <b>{p.name}</b>
            <small>{p.role}</small>
          </span>
        </a>
        {reports.length > 0 && (
          <button type="button" className="org__toggle" aria-expanded={isOpen} aria-label={`${isOpen ? "Ciutkan" : "Tampilkan"} tim ${p.name.split(" ")[0]} (${reports.length})`} onClick={(e) => toggle(p.id, e.currentTarget)}>
            {isOpen ? <Icon name="minus" /> : <b>{reports.length}</b>}
          </button>
        )}
      </div>
      {reports.length > 0 && isOpen && (
        <ul className="org__ul">
          {reports.map((x) => (
            <OrgNode key={x.id} p={x} open={open} toggle={toggle} />
          ))}
        </ul>
      )}
    </li>
  );
}
function Org() {
  useData();
  const [open, setOpen] = useState(() => new Set(["me"]));
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);
  const toggle = (id: string, el: HTMLElement) => {
    bump(el);
    const state = scroller.current && !reduced() ? Flip.getState(scroller.current.querySelectorAll(".org__node")) : null;
    flushSync(() =>
      setOpen((o) => {
        const n = new Set(o);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      }),
    );
    if (state)
      Flip.from(state, {
        duration: 0.6,
        ease: "expo.out",
        absolute: false,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out", stagger: 0.03, clearProps: "transform,opacity" }),
      });
  };
  const openAll = () => {
    const state = scroller.current ? Flip.getState(scroller.current.querySelectorAll(".org__node")) : null;
    flushSync(() => setOpen(new Set(S.people.filter((p) => S.people.some((x) => x.manager === p.id)).map((p) => p.id))));
    if (state && !reduced()) Flip.from(state, { duration: 0.6, ease: "expo.out", onEnter: (els) => gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.4 }) });
  };
  return (
    <section className="card org" aria-label="Struktur organisasi">
      <div className="chead">
        <div className="chead__text">
          <h2>Garis pelaporan</h2>
          <p>Buka cabang untuk melihat siapa melapor ke siapa. Setiap titik menunjukkan status orang itu saat ini.</p>
        </div>
        <button type="button" className="btn btn--sm" onClick={openAll}>
          <Icon name="plus" />
          Buka semua
        </button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => setOpen(new Set(["me"]))}>
          <Icon name="minus" />
          Ciutkan
        </button>
      </div>
      <div className="org__scroll" ref={scroller}>
        <ul className="org__ul org__ul--root">
          <OrgNode p={person("me")!} open={open} toggle={toggle} />
        </ul>
      </div>
    </section>
  );
}

export default function EmployeesView({ sub, params }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  const busy = S.people.filter((p) => ["working", "meeting"].includes(presence(p.id))).length;
  return (
    <div className="page" ref={ref}>
      <PageHead title="Karyawan" sub={`${S.people.length} orang di ${TEAMS.length} tim · ${busy} sedang bekerja`}>
        <button type="button" className="btn btn--primary magnetic" onClick={() => openAddPerson()}>
          <Icon name="userPlus" />
          Tambah karyawan
        </button>
      </PageHead>
      <SubTabs page="employees" sub={sub} />
      <TabView
        page="employees"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".card"));
          fadeIn(qsa(root, "tbody tr, .org__li"));
        }}
      >
        {sub === "teams" ? <Teams /> : sub === "org" ? <Org /> : <Directory id={params[0]} />}
      </TabView>
    </div>
  );
}

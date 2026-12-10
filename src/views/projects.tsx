"use client";

import { useRef, useState, type ReactNode } from "react";
import type { ViewProps } from ".";
import { StackBars } from "@/kit/charts";
import { addClient, byProject, client, person, project, range, S, setProjectStatus, spent, useData } from "@/kit/data";
import { eur2, fmtDate, fmtH0, fmtMins, num, pct, stLabel, prioLabel } from "@/kit/format";
import { EMAIL, failed, openNewProject, openNewTask } from "@/kit/forms";
import { Icon } from "@/kit/icon";
import { openModal, toast } from "@/kit/layers";
import { bump, fadeIn, qsa, revealCards } from "@/kit/motion";
import { href, navigate, useQuery, withSearch } from "@/kit/router";
import { DAY, dayT, now, sum, TODAY } from "@/kit/time";
import type { Project } from "@/kit/types";
import { Avatar, Empty, Field, invalid, Meter, PageHead, Pill, SearchInput, Seg, SubTabs, TabView, useDrawerParam, usePlay, type Errors, type Tone } from "@/kit/ui";

const STATUS_TONE: Record<string, Tone> = { active: "good", paused: "warn", done: "plain" };
const burnTone = (f: number) => (f >= 1 ? "bad" : f >= 0.8 ? "warn" : undefined);
const dueLabel = (t: number) => {
  const d = Math.round((t - TODAY) / DAY);
  return d < 0 ? `Terlambat ${-d} hari` : d === 0 ? "Tenggat hari ini" : `Tenggat ${d} hari lagi`;
};
/** Average hours a day over the last `n` days. */
const pace = (id: string, n = 30) => sum((S.ph[id] ?? []).slice(120 - n)) / n;
function forecast(p: Project) {
  const left = p.budget - spent(p.id);
  const r = pace(p.id);
  if (left <= 0) return { left, label: `Lewat ${fmtH0(-left)}`, bad: true, t: 0 };
  if (r < 0.05 || p.status !== "active") return { left, label: p.status === "active" ? "Belum ada jam terbaru" : "Ditunda", bad: false, t: 0 };
  const t = now() + (left / r) * DAY;
  return { left, label: fmtDate(t, true), bad: t < p.due, t };
}
const cap = (s: string) => stLabel(s);

function ProjectDrawer({ p }: { p: Project }) {
  useData();
  const logged = spent(p.id);
  const f = logged / p.budget;
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const end = 119 - (11 - i) * 7;
    const start = end - 6;
    const a = sum((S.ph[p.id] ?? []).slice(Math.max(0, start), end + 1));
    return { key: String(i), label: fmtDate(dayT(Math.max(0, start))), tip: `Minggu ${fmtDate(dayT(Math.max(0, start)))}`, a, b: 0 };
  });
  const by = new Map<string, number>();
  S.entries.filter((e) => e.project === p.id).forEach((e) => by.set(e.person, (by.get(e.person) ?? 0) + e.mins));
  const who = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const max = Math.max(1, ...who.map((x) => x[1]));
  const open = S.tasks.filter((t) => t.project === p.id && t.status !== "done").sort((a, b) => a.due - b.due);
  const lead = person(p.lead);
  const set = (status: string, verb: string) => {
    const was = p.status;
    setProjectStatus(p.id, status);
    toast(`${p.name} ${verb}`, { undo: () => setProjectStatus(p.id, was) });
  };
  return (
    <div className="pdrawer">
      <div className="pdrawer__top">
        <Pill tone={STATUS_TONE[p.status]} dot={false}>
          {cap(p.status)}
        </Pill>
        <span className="muted">
          {dueLabel(p.due)} · {fmtDate(p.due, true)}
        </span>
      </div>
      <dl className="facts">
        <div>
          <dt>Tercatat</dt>
          <dd>{fmtH0(logged)}</dd>
        </div>
        <div>
          <dt>Anggaran</dt>
          <dd>{fmtH0(p.budget)}</dd>
        </div>
        <div>
          <dt>Penanggung jawab</dt>
          <dd>{lead?.name ?? "—"}</dd>
        </div>
        <div>
          <dt>Ditagihkan</dt>
          <dd>{p.billable ? `Ya · ${eur2(client(p.client)?.rate ?? 0)}/jam` : "Internal"}</dd>
        </div>
      </dl>
      <div className="pburn">
        <span>
          <b>{pct(f)}</b> of budget used
        </span>
        <Meter value={logged} max={p.budget} tone={burnTone(f)} label="Anggaran terpakai" />
      </div>
      <section className="dsec">
        <h3>Jam per minggu</h3>
        <StackBars data={weeks} height={170} every={3} axis={(v) => num(v)} format={(v) => `${v.toFixed(0).replace(".", ",")}j`} names={["Tercatat", ""]} />
      </section>
      <section className="dsec">
        <h3>Siapa yang mencatat · dua minggu terakhir</h3>
        {who.length ? (
          <ul className="psplit">
            {who.map(([pid, mins]) => {
              const x = person(pid)!;
              return (
                <li key={pid}>
                  <Avatar name={x.name} photo={x.photo} size="sm" />
                  <span className="psplit__name">{x.name}</span>
                  <span className="psplit__track">
                    <i style={{ transform: `scaleX(${mins / max})` }} />
                  </span>
                  <b>{fmtMins(mins)}</b>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">Tidak ada waktu tercatat dalam dua minggu terakhir.</p>
        )}
      </section>
      <section className="dsec">
        <h3>Tugas terbuka · {open.length}</h3>
        {open.length ? (
          <ul className="mini">
            {open.slice(0, 6).map((t) => (
              <li key={t.id}>
                <span className="cell__text">
                  <b>{t.title}</b>
                  <small>
                    {person(t.assignee)?.name} · {fmtDate(t.due)}
                  </small>
                </span>
                <span className={`prio prio--${t.priority}`}>{prioLabel(t.priority)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Tidak ada tugas terbuka.</p>
        )}
        <button type="button" className="btn btn--sm" style={{ marginTop: 10 }} onClick={() => openNewTask({ project: p.id })}>
          <Icon name="plus" />
          Tambah tugas
        </button>
      </section>
      <div className="btnrow btnrow--x pdrawer__acts">
        {p.status === "active" && (
          <button type="button" className="btn" onClick={() => set("paused", "dijeda")}>
            <Icon name="pause" />
            Jeda
          </button>
        )}
        {p.status === "paused" && (
          <button type="button" className="btn" onClick={() => set("active", "dilanjutkan")}>
            <Icon name="play" />
            Lanjutkan
          </button>
        )}
        {p.status === "done" ? (
          <button type="button" className="btn" onClick={() => set("active", "dibuka kembali")}>
            <Icon name="refresh" />
            Buka kembali
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={() => set("done", "diselesaikan")}>
            <Icon name="check" />
            Selesaikan
          </button>
        )}
      </div>
    </div>
  );
}

function All({ id }: { id?: string }) {
  useData();
  const [status, setStatus] = useQuery("status", "active");
  const [q, setQ] = useQuery("q", "");
  useDrawerParam(id, "projects/all", (pid) => {
    const p = project(pid);
    return p ? { title: p.name, sub: client(p.client)?.name, body: () => <ProjectDrawer p={p} /> } : null;
  });
  const needle = q.trim().toLowerCase();
  const list = S.projects.filter((p) => (status === "all" || p.status === status) && (!needle || [p.name, client(p.client)?.name ?? ""].some((s) => s.toLowerCase().includes(needle))));
  const count = (s: string) => S.projects.filter((p) => s === "all" || p.status === s).length;
  return (
    <>
      <div className="toolbar">
        <Seg label="Status" value={status} onChange={setStatus} options={["active", "paused", "done", "all"].map((s) => ({ id: s, label: `${s === "done" ? "Selesai" : s === "all" ? "Semua" : cap(s)} ${count(s)}` }))} />
        <div className="toolbar__search">
          <SearchInput value={q} onChange={setQ} placeholder="Cari proyek atau klien" />
        </div>
      </div>
      {list.length ? (
        <div className="pgrid">
          {list.map((p) => {
            const logged = spent(p.id);
            const f = logged / p.budget;
            const lead = person(p.lead);
            const late = p.status !== "done" && p.due < TODAY;
            return (
              <button key={p.id} type="button" className="card pcard" data-lift onClick={() => navigate(withSearch(`projects/all/${p.id}`))} aria-label={`${p.name}, ${pct(f)} dari anggaran`}>
                <span className="pcard__head">
                  <i className={`pmark pmark--${p.hue}`} />
                  <span className="cell__text">
                    <b>{p.name}</b>
                    <small>{client(p.client)?.name}</small>
                  </span>
                  <Pill tone={STATUS_TONE[p.status]} dot={false}>
                    {p.status === "done" ? "Selesai" : cap(p.status)}
                  </Pill>
                </span>
                <span className="pcard__burn">
                  <span>
                    <b>{fmtH0(logged)}</b>
                    <small className="muted"> dari {fmtH0(p.budget)}</small>
                  </span>
                  <b className={f >= 1 ? "bad" : f >= 0.8 ? "warn" : ""}>{pct(f)}</b>
                </span>
                <Meter value={logged} max={p.budget} tone={burnTone(f)} label={`Anggaran ${p.name} terpakai`} />
                <span className="pcard__foot">
                  <span className="avstack">
                    {p.members.slice(0, 4).map((m) => {
                      const x = person(m)!;
                      return <Avatar key={m} name={x.name} photo={x.photo} size="sm" />;
                    })}
                    {p.members.length > 4 && <span className="avstack__more">+{p.members.length - 4}</span>}
                  </span>
                  <span className="pcard__lead">
                    {lead && (
                      <>
                        Lead <b>{lead.name.split(" ")[0]}</b>
                      </>
                    )}
                  </span>
                  <span className={`pcard__due${late ? " bad" : ""}`}>
                    <Icon name="calendar" size="sm" />
                    {p.status === "done" ? "Terkirim" : dueLabel(p.due)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <section className="card">
          <Empty icon="folder" title="Tidak ada proyek" body="Coba status atau pencarian lain.">
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setQ("");
                setStatus("all");
              }}
            >
              Tampilkan semua
            </button>
          </Empty>
        </section>
      )}
    </>
  );
}

function Budgets() {
  useData();
  const [sort, setSort] = useQuery("sort", "pct");
  const [order, setOrder] = useQuery("order", "desc");
  const rows = S.projects.map((p) => {
    const logged = spent(p.id);
    return { p, logged, f: logged / p.budget, fc: forecast(p) };
  });
  const val = (r: (typeof rows)[number]) => (sort === "name" ? r.p.name : sort === "left" ? r.fc.left : sort === "budget" ? r.p.budget : sort === "logged" ? r.logged : r.f);
  rows.sort((a, b) => {
    const x = val(a);
    const y = val(b);
    const c = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
    return order === "asc" ? c : -c;
  });
  const th = (k: string, label: ReactNode, cls = "") => (
    <th className={cls} aria-sort={sort === k ? (order === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        className="sorth"
        onClick={() => {
          if (sort === k) setOrder(order === "asc" ? "desc" : "asc");
          else {
            setSort(k);
            setOrder(k === "name" ? "asc" : "desc");
          }
        }}
      >
        {label}
        {sort === k && <Icon name={order === "asc" ? "up" : "down"} size="sm" />}
      </button>
    </th>
  );
  const over = rows.filter((r) => r.f >= 1).length;
  const near = rows.filter((r) => r.f >= 0.8 && r.f < 1).length;
  return (
    <>
      <div className="statrow">
        <div className="card stat">
          <small>
            <Icon name="target" size="sm" />
            Dianggarkan
          </small>
          <b>{fmtH0(sum(rows.map((r) => r.p.budget)))}</b>
        </div>
        <div className="card stat">
          <small>
            <Icon name="clock" size="sm" />
            Tercatat
          </small>
          <b>{fmtH0(sum(rows.map((r) => r.logged)))}</b>
        </div>
        <div className="card stat">
          <small>
            <Icon name="alert" size="sm" />
            Lewat 80%
          </small>
          <b className={near ? "warn" : ""}>{near}</b>
        </div>
        <div className="card stat">
          <small>
            <Icon name="alert" size="sm" />
            Melebihi anggaran
          </small>
          <b className={over ? "bad" : ""}>{over}</b>
        </div>
      </div>
      <section className="card card--flush">
        <div className="table-wrap">
          <table className="table table--cards pbudget">
            <thead>
              <tr>
                {th("name", "Proyek")}
                {th("budget", "Anggaran", "r")}
                {th("logged", "Tercatat", "r")}
                {th("left", "Sisa", "r")}
                {th("pct", "Pemakaian")}
                <th>Habis dengan laju ini</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, logged, f, fc }) => (
                <tr key={p.id} className={`is-click${f >= 1 ? " is-over" : ""}`} tabIndex={0} onClick={() => navigate(`projects/all/${p.id}`)} onKeyDown={(e) => e.key === "Enter" && navigate(`projects/all/${p.id}`)}>
                  <td>
                    <span className="cell">
                      <i className={`pmark pmark--${p.hue}`} />
                      <span className="cell__text">
                        <b>{p.name}</b>
                        <small>
                          {client(p.client)?.name} · {stLabel(p.status)}
                        </small>
                      </span>
                    </span>
                  </td>
                  <td className="r" data-hide-phone>
                    {fmtH0(p.budget)}
                  </td>
                  <td className="r" data-hide-phone>
                    {fmtH0(logged)}
                  </td>
                  <td className={`r${fc.left < 0 ? " bad" : ""}`}>
                    <b>{fc.left < 0 ? `−${fmtH0(-fc.left)}` : fmtH0(fc.left)}</b>
                  </td>
                  <td className="pbudget__burn">
                    <span>
                      <Meter value={logged} max={p.budget} tone={burnTone(f)} label={`${p.name} burn`} />
                      <b className={f >= 1 ? "bad" : f >= 0.8 ? "warn" : ""}>{pct(f)}</b>
                    </span>
                  </td>
                  <td data-hide-phone>
                    <span className={fc.bad ? "bad" : "muted"}>{fc.label}</span>
                    {fc.t > 0 && (
                      <small className="muted block">
                        {fmtH0(pace(p.id) * 7)}/minggu · tenggat {fmtDate(p.due)}
                      </small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function ClientForm({ close }: { close: () => void }) {
  const [f, set] = useState({ name: "", contact: "", email: "", rate: "300000", city: "" });
  const [errs, setErrs] = useState<Errors>({});
  return (
    <form
      className="formgrid"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const rate = Number(f.rate.replace(/\D/g, ""));
        const er = {
          "cl-n": f.name.trim().length < 2 ? "Isi nama klien." : S.clients.some((c) => c.name.toLowerCase() === f.name.trim().toLowerCase()) ? "Klien itu sudah ada." : undefined,
          "cl-c": f.contact.trim().split(/\s+/).length >= 2 ? undefined : "Nama depan dan belakang kontak Anda.",
          "cl-e": EMAIL.test(f.email.trim()) ? undefined : "Format alamat email tidak valid.",
          "cl-r": rate >= 0 && rate <= 5000000 ? undefined : "Tarif per jam antara Rp0 dan Rp5.000.000.",
          "cl-t": f.city.trim() ? undefined : "Di mana lokasinya?",
        };
        setErrs(er);
        if (failed(e.currentTarget, er)) return;
        addClient({ name: f.name.trim(), contact: f.contact.trim(), email: f.email.trim(), rate, city: f.city.trim() });
        close();
        toast(`${f.name.trim()} ditambahkan`);
      }}
    >
      <Field id="cl-n" label="Perusahaan" error={errs["cl-n"]} span>
        <input className="input" {...invalid(errs, "cl-n")} value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} placeholder="Hotel Pangeran Pekanbaru" />
      </Field>
      <Field id="cl-c" label="Kontak" error={errs["cl-c"]}>
        <input className="input" {...invalid(errs, "cl-c")} value={f.contact} onChange={(e) => set({ ...f, contact: e.target.value })} />
      </Field>
      <Field id="cl-e" label="Email" error={errs["cl-e"]}>
        <input className="input" type="email" {...invalid(errs, "cl-e")} value={f.email} onChange={(e) => set({ ...f, email: e.target.value })} />
      </Field>
      <Field id="cl-r" label="Tarif per jam (Rp)" error={errs["cl-r"]}>
        <input className="input" inputMode="numeric" {...invalid(errs, "cl-r")} value={f.rate} onChange={(e) => set({ ...f, rate: e.target.value })} />
      </Field>
      <Field id="cl-t" label="Kota" error={errs["cl-t"]}>
        <input className="input" {...invalid(errs, "cl-t")} value={f.city} onChange={(e) => set({ ...f, city: e.target.value })} />
      </Field>
      <div className="formfoot span2">
        <button type="button" className="btn" onClick={close}>
          Batal
        </button>
        <button type="submit" className="btn btn--primary">
          <Icon name="plus" />
          Tambah klien
        </button>
      </div>
    </form>
  );
}
const openAddClient = () => openModal({ title: "Tambah klien", sub: "Tarifnya menentukan harga setiap jam yang ditagihkan di proyek mereka.", body: (c) => <ClientForm close={c} /> });

function Clients() {
  useData();
  const [q, setQ] = useQuery("q", "");
  const r = range();
  const hours = byProject(r, "all");
  const needle = q.trim().toLowerCase();
  const rows = S.clients
    .filter((c) => !needle || [c.name, c.contact, c.city].some((s) => s.toLowerCase().includes(needle)))
    .map((c) => {
      const projs = S.projects.filter((p) => p.client === c.id);
      const billable = sum(hours.filter((x) => x.project.client === c.id && x.project.billable).map((x) => x.h));
      const h = sum(hours.filter((x) => x.project.client === c.id).map((x) => x.h));
      return { c, projs, active: projs.filter((p) => p.status === "active").length, h, value: billable * c.rate };
    })
    .sort((a, b) => b.value - a.value || b.h - a.h);
  const total = sum(rows.map((x) => x.value));
  return (
    <>
      <div className="toolbar">
        <div className="toolbar__search">
          <SearchInput value={q} onChange={setQ} placeholder="Cari klien, kontak, atau kota" />
        </div>
        <span className="muted pclients__sum">
          Ditagihkan {r.label}: <b>{eur2(total)}</b>
        </span>
        <button
          type="button"
          className="btn toolbar__end"
          onClick={(e) => {
            bump(e.currentTarget);
            openAddClient();
          }}
        >
          <Icon name="plus" />
          Tambah klien
        </button>
      </div>
      <section className="card card--flush">
        {rows.length ? (
          <div className="table-wrap">
            <table className="table table--cards">
              <thead>
                <tr>
                  <th>Klien</th>
                  <th data-hide-phone>Kontak</th>
                  <th className="r" data-hide-phone>
                    Tarif
                  </th>
                  <th>Proyek</th>
                  <th className="r" data-hide-phone>
                    Jam
                  </th>
                  <th className="r">Nilai tagihan</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ c, projs, active, h, value }) => (
                  <tr key={c.id}>
                    <td>
                      <span className="cell">
                        <span className="pclient__mono" aria-hidden="true">
                          {c.name.slice(0, 1)}
                        </span>
                        <span className="cell__text">
                          <b>{c.name}</b>
                          <small>
                            {c.city} · sejak {fmtDate(c.since, true)}
                          </small>
                        </span>
                      </span>
                    </td>
                    <td data-hide-phone>
                      <span className="cell__text">
                        <b>{c.contact}</b>
                        <small>
                          <a href={`mailto:${c.email}`}>{c.email}</a>
                        </small>
                      </span>
                    </td>
                    <td className="r" data-hide-phone>
                      {c.rate ? `${eur2(c.rate)}/jam` : "Internal"}
                    </td>
                    <td>
                      <span className="pclient__projs">
                        {projs.length ? (
                          projs.map((p) => (
                            <a key={p.id} href={href("projects", "all", p.id)} title={p.name}>
                              <i className={`pmark pmark--${p.hue}`} />
                            </a>
                          ))
                        ) : (
                          <span className="muted">Belum ada</span>
                        )}
                        <small className="muted">{active} aktif</small>
                      </span>
                    </td>
                    <td className="r" data-hide-phone>
                      {fmtH0(h)}
                    </td>
                    <td className="r">
                      <b>{c.rate ? eur2(value) : "—"}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon="building" title="Tidak ada klien yang cocok" body="Coba nama atau kota lain." />
        )}
      </section>
    </>
  );
}

export default function ProjectsView({ sub, params }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  const active = S.projects.filter((p) => p.status === "active").length;
  const hot = S.projects.filter((p) => spent(p.id) >= p.budget * 0.8 && p.status === "active").length;
  return (
    <div className="page" ref={ref}>
      <PageHead title="Proyek" sub={`${active} proyek aktif untuk ${S.clients.length - 1} klien${hot ? ` · ${hot} lewat 80% anggaran` : ""}`}>
        <button type="button" className="btn btn--primary magnetic" onClick={() => openNewProject()}>
          <Icon name="plus" />
          Proyek baru
        </button>
      </PageHead>
      <SubTabs page="projects" sub={sub} />
      <TabView
        page="projects"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".card"));
          fadeIn(qsa(root, "tbody tr"));
        }}
      >
        {sub === "budgets" ? <Budgets /> : sub === "clients" ? <Clients /> : <All id={params[0]} />}
      </TabView>
    </div>
  );
}

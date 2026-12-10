"use client";

import { useMemo, useRef } from "react";
import type { ViewProps } from ".";
import { AreaChart, HBars, Ring, StackBars, type Col } from "@/kit/charts";
import { byProject, daily, hoursOn, idleOn, leaveDays, MARK_LABEL, mark, person, personHours, productivity, project, range, RANGES, S, TEAMS, teamPeople, useData } from "@/kit/data";
import { fmtDate, fmtH0, fmtH1, fmtMins, hm, num, pct } from "@/kit/format";
import { downloadCsv } from "@/kit/forms";
import { Icon, type IconName } from "@/kit/icon";
import { bump, fadeIn, qsa, revealCards } from "@/kit/motion";
import { href, navigate, setQuery, useQuery, withSearch } from "@/kit/router";
import { dayT, isWeekend, sum } from "@/kit/time";
import type { Range, RangeId } from "@/kit/types";
import { Avatar, CountUp, Empty, Meter, PageHead, Pill, SearchInput, Seg, SubTabs, TabView, useDrawerParam, usePlay } from "@/kit/ui";

const short = (t: number) => new Date(t).toLocaleDateString("id-ID", { month: "short", day: "2-digit" });
/** A label step that lands on the last bar. */
const every = (n: number, target = 7) => {
  const k = Math.max(1, Math.ceil(n / target));
  for (let s = k; s <= k + 3; s++) if ((n - 1) % s === 0) return s;
  return k;
};
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const workdays = (r: Range) => r.days.filter((d) => !isWeekend(dayT(d)) && !S.holidays.some((h) => !h.half && h.t === dayT(d))).length;

function stats(id: string, r: Range) {
  const p = person(id)!;
  const prod = personHours(id, r);
  const idle = sum(r.days.map((d) => idleOn(id, d)));
  const inRange = S.entries.filter((e) => e.person === id && e.start >= r.from && e.start < r.to + 864e5);
  const es = inRange.length ? inRange : S.entries.filter((e) => e.person === id);
  const bill = es.length ? sum(es.filter((e) => e.billable).map((e) => e.mins)) / (sum(es.map((e) => e.mins)) || 1) : 0;
  const expected = (workdays(r) * p.capacity) / 5;
  return { p, prod, idle, bill, expected, load: expected ? prod / expected : 0 };
}
type Stat = ReturnType<typeof stats>;

function Hours({ open }: { open?: string }) {
  useData();
  const r = range();
  const [by, setBy] = useQuery("by", "person");
  const [sort] = useQuery("sort", "prod");
  const [dir, setDir] = useQuery("dir", "desc");
  const [q, setQ] = useQuery("q", "");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => teamPeople().map((p) => stats(p.id, r)), [r.label, S.view.team, S.entries.length]);
  const data = useMemo<Col[]>(
    () =>
      by === "project"
        ? byProject(r).map((x) => ({ key: x.project.id, label: x.project.name.split(" ")[0], tip: x.project.name, a: x.h, b: 0 }))
        : by === "team"
          ? TEAMS.filter((t) => S.view.team === "all" || t === S.view.team).map((t) => {
              const g = rows.filter((x) => x.p.team === t);
              return { key: t, label: t, tip: `${t} · ${g.length} orang`, a: sum(g.map((x) => x.prod)), b: sum(g.map((x) => x.idle)) };
            })
          : rows.map((x) => ({ key: x.p.id, label: x.p.name.split(" ")[0], tip: `${x.p.name} · ${x.p.role}`, a: x.prod, b: x.idle })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [by, rows],
  );
  const list = rows
    .filter((x) => !q || `${x.p.name} ${x.p.role} ${x.p.team}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const v = (x: Stat) => (sort === "name" ? x.p.name : (x[sort as keyof Stat] as number));
      const x = v(a);
      const y = v(b);
      const c = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
      return dir === "asc" ? c : -c;
    });
  const th = (k: string, label: string, right = true) => (
    <th className={right ? "r" : ""} aria-sort={sort === k ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        className={`sortbtn${sort === k ? " is-on" : ""}`}
        onClick={() => {
          if (sort === k) setDir(dir === "asc" ? "desc" : "asc");
          else setQuery({ sort: k === "prod" ? null : k, dir: k === "name" ? "asc" : null });
        }}
      >
        {label}
        <Icon name={sort === k && dir === "asc" ? "up" : "down"} />
      </button>
    </th>
  );
  const prod = sum(rows.map((x) => x.prod));
  const idle = sum(rows.map((x) => x.idle));
  const exp = sum(rows.map((x) => x.expected));
  useDrawerParam(open, "reports/hours", (id) => {
    const p = person(id);
    return p ? { title: p.name, sub: `${p.role} · ${r.label}`, body: () => <PersonReport id={id} /> } : null;
  });
  const go = (id: string) => navigate(withSearch(`reports/hours/${id}`));
  return (
    <>
      <div className="statrow">
        <div className="card stat">
          <small>
            <Icon name="clock" size="sm" />
            Produktif
          </small>
          <CountUp className="stat__v" value={prod} format={fmtH0} />
        </div>
        <div className="card stat">
          <small>
            <Icon name="pause" size="sm" />
            Idle
          </small>
          <CountUp className="stat__v" value={idle} format={fmtH0} />
        </div>
        <div className="card stat">
          <small>
            <Icon name="target" size="sm" />
            Dari kapasitas
          </small>
          <CountUp className="stat__v" value={exp ? (prod / exp) * 100 : 0} format={(n) => `${n.toFixed(1)}%`} />
        </div>
        <div className="card stat">
          <small>
            <Icon name="users" size="sm" />
            Orang
          </small>
          <CountUp className="stat__v" value={rows.length} format={(n) => num(n)} />
        </div>
      </div>
      <section className="card rp__chart" aria-labelledby="rh-c">
        <div className="chead">
          <div className="chead__text">
            <h2 id="rh-c">Jam per {by === "person" ? "orang" : by === "project" ? "proyek" : "tim"}</h2>
            <p>
              {r.label}
              {S.view.team === "all" ? "" : ` · ${S.view.team}`}
            </p>
          </div>
          <Seg
            label="Kelompokkan"
            value={by}
            onChange={setBy}
            options={[
              { id: "person", label: "Per orang" },
              { id: "project", label: "Per proyek" },
              { id: "team", label: "Per tim" },
            ]}
          />
        </div>
        <StackBars data={data} height={250} every={every(data.length)} axis={(v) => num(v)} format={(v) => `${v.toFixed(+(v < 10)).replace(".", ",")}j`} names={by === "project" ? ["Tercatat", ""] : ["Produktif", "Idle"]} />
      </section>
      <section className="card card--flush" aria-labelledby="rh-t">
        <div className="chead tablehead">
          <div className="chead__text">
            <h2 id="rh-t">Jam semua orang</h2>
            <p>
              {list.length} dari {rows.length} orang
            </p>
          </div>
          <span className="tablehead__search">
            <SearchInput value={q} onChange={setQ} placeholder="Cari orang" />
          </span>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() =>
              downloadCsv(`ntadash-jam-kerja-${iso(r.from)}-${iso(r.to)}.csv`, [
                ["Karyawan", "Tim", "Jam produktif", "Jam idle", "% ditagihkan", "% dari kapasitas"],
                ...list.map((x) => [x.p.name, x.p.team, x.prod.toFixed(1), x.idle.toFixed(1), (x.bill * 100).toFixed(0), (x.load * 100).toFixed(0)]),
              ])
            }
          >
            <Icon name="download" />
            CSV
          </button>
        </div>
        {list.length ? (
          <div className="table-wrap">
            <table className="table table--cards rp__table">
              <thead>
                <tr>
                  {th("name", "Karyawan", false)}
                  <th data-hide-phone>Tim</th>
                  {th("prod", "Produktif")}
                  {th("idle", "Idle")}
                  {th("bill", "Ditagihkan")}
                  {th("load", "Dari kapasitas")}
                </tr>
              </thead>
              <tbody>
                {list.map((x) => (
                  <tr key={x.p.id} className="is-click" onClick={() => go(x.p.id)}>
                    <td>
                      <a
                        className="cell"
                        href={href("reports", "hours", x.p.id)}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          go(x.p.id);
                        }}
                      >
                        <Avatar name={x.p.name} photo={x.p.photo} size="sm" />
                        <span className="cell__text">
                          <b>{x.p.name}</b>
                          <small>{x.p.role}</small>
                        </span>
                      </a>
                    </td>
                    <td data-hide-phone className="muted">
                      {x.p.team}
                    </td>
                    <td className="r">
                      <b>{fmtH1(x.prod)}</b>
                    </td>
                    <td className="r muted" data-hide-phone>
                      {fmtH1(x.idle)}
                    </td>
                    <td className="r" data-hide-phone>
                      {pct(x.bill)}
                    </td>
                    <td className="r">
                      <span className="rp__load">
                        <Meter value={Math.min(x.prod, x.expected * 1.2)} max={x.expected * 1.2 || 1} tone={x.load > 1.05 ? "warn" : x.load < 0.7 ? "bad" : undefined} label={`${pct(x.load)} dari kapasitas`} />
                        <b>{pct(x.load)}</b>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={`Tidak ada yang cocok dengan “${q}”`} body="Coba nama, jabatan, atau tim.">
            <button type="button" className="btn btn--sm" onClick={() => setQ("")}>
              Hapus pencarian
            </button>
          </Empty>
        )}
      </section>
    </>
  );
}

function PersonReport({ id }: { id: string }) {
  useData();
  const r = range();
  const s = stats(id, r);
  const data: Col[] = r.days.map((d) => ({
    key: String(d),
    label: short(dayT(d)),
    tip: new Date(dayT(d)).toLocaleDateString("id-ID", { weekday: "short", month: "short", day: "numeric" }),
    a: hoursOn(id, d),
    b: idleOn(id, d),
    muted: isWeekend(dayT(d)),
  }));
  const marks = r.days.map((d) => mark(id, d));
  return (
    <div className="rp__person">
      <div className="profhead">
        <Avatar name={s.p.name} photo={s.p.photo} size="lg" />
        <div>
          <b>{s.p.name}</b>
          <small className="muted">
            {s.p.team} · {s.p.capacity} jam/minggu · {s.p.place}
          </small>
        </div>
      </div>
      <dl className="facts">
        <div>
          <dt>Produktif</dt>
          <dd>{fmtH1(s.prod)}</dd>
        </div>
        <div>
          <dt>Idle</dt>
          <dd>{fmtH1(s.idle)}</dd>
        </div>
        <div>
          <dt>Ditagihkan</dt>
          <dd>{pct(s.bill)}</dd>
        </div>
        <div>
          <dt>Dari kapasitas</dt>
          <dd>{pct(s.load)}</dd>
        </div>
      </dl>
      <StackBars data={data} height={190} every={every(data.length, 5)} axis={(v) => num(v)} format={(v) => `${v.toFixed(1).replace(".", ",")}j`} />
      <div className="dsec">
        <h3>Kehadiran</h3>
        <div className="rp__att">
          {["P", "R", "L", "V", "A"].map((m) => (
            <span key={m}>
              <b>{marks.filter((x) => x === m).length}</b>
              <small>{MARK_LABEL[m]}</small>
            </span>
          ))}
        </div>
      </div>
      <a className="btn btn--block" href={href("time", "timesheets") + `?who=${id}`}>
        <Icon name="clock" />
        Buka timesheet
      </a>
    </div>
  );
}

const TEAM_HUE: Record<string, string> = { "Desain": "peach", "Teknologi": "sky", "Produk": "teal", "Pemasaran": "sand", "Operasional": "slate" };
function Productivity() {
  useData();
  const r = range();
  const days = daily(r).filter((d) => !isWeekend(d.t) && d.productive + d.idle > 0);
  const pr = productivity();
  const ppl = teamPeople()
    .map((p) => {
      const s = stats(p.id, r);
      return { ...s, share: s.idle / (s.prod + s.idle || 1) };
    })
    .filter((x) => x.prod > 0);
  const most = ppl
    .slice()
    .sort((a, b) => b.share - a.share)
    .slice(0, 5);
  const least = ppl
    .slice()
    .sort((a, b) => a.share - b.share)
    .slice(0, 5);
  const teams = TEAMS.filter((t) => S.view.team === "all" || t === S.view.team).map((t) => ({
    id: t,
    label: t,
    sub: `${teamPeople(t).length} orang`,
    v: sum(teamPeople(t).map((p) => personHours(p.id, r))),
    hue: TEAM_HUE[t],
  }));
  const parts = [
    { id: "p", tone: "a", label: "Produktif", v: pr.productive, f: pr.share.productive },
    { id: "i", tone: "b", label: "Idle", v: pr.idle, f: pr.share.idle },
    { id: "o", tone: "c", label: "Offline", v: pr.offline, f: pr.share.offline },
  ];
  const rank = (list: typeof ppl, tone?: "warn") => (
    <ul className="mini rp__rank">
      {list.map((x, i) => (
        <li key={x.p.id}>
          <span className="rp__n">{i + 1}</span>
          <Avatar name={x.p.name} photo={x.p.photo} size="sm" />
          <a className="cell__text" href={href("reports", "hours", x.p.id)}>
            <b>{x.p.name}</b>
            <small>{x.p.role}</small>
          </a>
          <span className="rp__share">
            <Meter value={x.share} max={0.3} tone={tone} label={`${pct(x.share, 1)} idle`} />
            <b>{pct(x.share, 1)}</b>
          </span>
        </li>
      ))}
      {!list.length && <li className="muted">Tidak ada yang mencatat waktu di rentang ini.</li>}
    </ul>
  );
  return (
    <>
      <div className="rp__top">
        <section className="card" aria-labelledby="rp-a">
          <div className="chead">
            <div className="chead__text">
              <h2 id="rp-a">Porsi produktif per hari</h2>
              <p>Hari kerja, {r.label}</p>
            </div>
          </div>
          {days.length ? (
            <AreaChart
              height={250}
              labels={days.map((d) => short(d.t))}
              format={(n) => `${n.toFixed(1)}%`}
              axis={(n) => `${Math.round(n)}%`}
              lines={[
                { name: "Produktif", values: days.map((d) => (d.productive / (d.productive + d.idle)) * 100), color: "var(--accent)" },
                { name: "Idle", values: days.map((d) => (d.idle / (d.productive + d.idle)) * 100), color: "var(--accent-2-line)", dash: true },
              ]}
            />
          ) : (
            <Empty icon="chartSq" title="Tidak ada hari kerja di rentang ini" />
          )}
        </section>
        <section className="card rp__ring" aria-labelledby="rp-r">
          <div className="chead">
            <div className="chead__text">
              <h2 id="rp-r">Ke mana jam kerja digunakan</h2>
              <p>Waktu shift, {r.label}</p>
            </div>
          </div>
          <div className="rp__ringbody">
            <Ring parts={parts.map((p) => ({ id: p.id, v: p.v, tone: p.tone }))} size={150} label="Produktif" />
            <ul className="dprod__legend">
              {parts.map((p) => (
                <li key={p.id}>
                  <i className={`legend-dot legend-dot--${p.tone}`} />
                  <span>
                    <b>{pct(p.f)}</b>
                    <small>{p.label}</small>
                  </span>
                  <em>{fmtH0(p.v)}</em>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
      <div className="g3 rp__bottom">
        <section className="card" aria-labelledby="rp-m">
          <div className="chead">
            <div className="chead__text">
              <h2 id="rp-m">Paling banyak idle</h2>
              <p>Porsi idle dari waktu tercatat</p>
            </div>
          </div>
          {rank(most, "warn")}
        </section>
        <section className="card" aria-labelledby="rp-l">
          <div className="chead">
            <div className="chead__text">
              <h2 id="rp-l">Paling sedikit idle</h2>
              <p>Paling fokus di rentang ini</p>
            </div>
          </div>
          {rank(least)}
        </section>
        <section className="card" aria-labelledby="rp-t">
          <div className="chead">
            <div className="chead__text">
              <h2 id="rp-t">Jam per tim</h2>
              <p>Jam produktif</p>
            </div>
          </div>
          <HBars rows={teams} format={fmtH0} />
        </section>
      </div>
    </>
  );
}

type Dataset = { label: string; icon: IconName; note: string; cols: string[]; rows: (r: Range, team: string) => string[][] };
const SETS: Record<string, Dataset> = {
  entries: {
    label: "Catatan waktu",
    icon: "clock",
    note: "Catatan tunggal disimpan untuk 14 hari terakhir; hari yang lebih lama berupa total harian (lihat Jam kerja).",
    cols: ["Tanggal", "Mulai", "Karyawan", "Tim", "Proyek", "Tugas", "Durasi", "Menit", "Ditagihkan", "Status"],
    rows: (r, team) =>
      S.entries
        .filter((e) => e.start >= r.from && e.start < r.to + 864e5 && (team === "all" || person(e.person)?.team === team))
        .sort((a, b) => b.start - a.start)
        .map((e) => [
          iso(e.start),
          new Date(e.start).toTimeString().slice(0, 5),
          person(e.person)?.name ?? "",
          person(e.person)?.team ?? "",
          project(e.project)?.name ?? "",
          e.task,
          fmtMins(e.mins),
          String(e.mins),
          e.billable ? "ya" : "tidak",
          e.status,
        ]),
  },
  attendance: {
    label: "Kehadiran",
    icon: "calendar",
    note: "Satu baris per orang dan hari kerja.",
    cols: ["Tanggal", "Karyawan", "Tim", "Status", "Jam masuk", "Jam produktif", "Jam idle"],
    rows: (r, team) =>
      r.days
        .slice()
        .reverse()
        .filter((d) => !isWeekend(dayT(d)))
        .flatMap((d) =>
          teamPeople(team).map((p) => {
            const m = mark(p.id, d);
            const c = S.checkIn[p.id]?.[d] ?? 0;
            return [iso(dayT(d)), p.name, p.team, MARK_LABEL[m] ?? m, c ? hm(c) : "", hoursOn(p.id, d).toFixed(1), idleOn(p.id, d).toFixed(1)];
          }),
        ),
  },
  leave: {
    label: "Cuti",
    icon: "umbrella",
    note: "Pengajuan yang beririsan dengan rentang.",
    cols: ["Karyawan", "Tim", "Jenis", "Dari", "Sampai", "Hari kerja", "Status", "Diajukan"],
    rows: (r, team) =>
      S.leave
        .filter((l) => l.to >= r.from && l.from < r.to + 864e5 && (team === "all" || person(l.person)?.team === team))
        .map((l) => [person(l.person)?.name ?? "", person(l.person)?.team ?? "", l.kind, iso(l.from), iso(l.to), String(leaveDays(l)), l.status, iso(l.asked)]),
  },
  tasks: {
    label: "Tugas",
    icon: "clipCheck",
    note: "Tugas yang jatuh tempo, selesai, atau dibuat di rentang ini.",
    cols: ["Tugas", "Proyek", "Penanggung jawab", "Tim", "Prioritas", "Status", "Tenggat", "Selesai", "Estimasi jam"],
    rows: (r, team) =>
      S.tasks
        .filter((t) => [t.due, t.doneAt ?? 0, t.created].some((x) => x >= r.from && x < r.to + 864e5) && (team === "all" || person(t.assignee)?.team === team))
        .map((t) => [t.title, project(t.project)?.name ?? "", person(t.assignee)?.name ?? "", person(t.assignee)?.team ?? "", t.priority, t.status, iso(t.due), t.doneAt ? iso(t.doneAt) : "", String(t.est)]),
  },
};

function Export() {
  useData();
  const [ds] = useQuery("ds", "entries");
  const [rid, setRid] = useQuery("r", S.view.range);
  const [team, setTeam] = useQuery("team", "all");
  const [colsQ] = useQuery("cols", "");
  const set = SETS[ds] ?? SETS.entries;
  const r = range(rid as RangeId);
  const cols = colsQ ? set.cols.filter((c) => colsQ.split(",").includes(c)) : set.cols;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => set.rows(r, team), [ds, rid, team, S.entries.length, S.leave.length, S.tasks.length]);
  const idx = cols.map((c) => set.cols.indexOf(c));
  const toggle = (c: string, on: boolean) => {
    const next = on ? set.cols.filter((x) => cols.includes(x) || x === c) : cols.filter((x) => x !== c);
    setQuery({ cols: next.length === set.cols.length ? null : next.join(",") || "_" });
  };
  return (
    <div className="rx">
      <section className="card rx__form" aria-label="Susun laporan">
        <div className="field">
          <span>Kumpulan data</span>
          <div className="rx__sets" role="radiogroup" aria-label="Kumpulan data">
            {Object.keys(SETS).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={ds === k}
                className="rx__set"
                onClick={(e) => {
                  bump(e.currentTarget);
                  setQuery({ ds: k === "entries" ? null : k, cols: null });
                }}
              >
                <Icon name={SETS[k].icon} />
                {SETS[k].label}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Rentang</span>
          <select className="select" value={rid} onChange={(e) => setRid(e.target.value)}>
            {RANGES.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label} · {range(x.id).label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tim</span>
          <select className="select" value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="all">Semua tim</option>
            {TEAMS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <fieldset className="rx__cols">
          <legend>Kolom</legend>
          {set.cols.map((c) => (
            <label key={c} className="checkline">
              <input type="checkbox" checked={cols.includes(c)} onChange={(e) => toggle(c, e.target.checked)} />
              {c}
            </label>
          ))}
        </fieldset>
        <p className="muted rx__note">
          <Icon name="info" size="sm" />
          {set.note}
        </p>
        <button
          type="button"
          className="btn btn--primary btn--block magnetic"
          disabled={!rows.length || !cols.length}
          onClick={() => downloadCsv(`ntadash-${ds}-${iso(r.from)}-${iso(r.to)}.csv`, [cols, ...rows.map((row) => idx.map((i) => row[i] ?? ""))])}
        >
          <Icon name="download" />
          Unduh CSV · {num(rows.length)} baris
        </button>
      </section>
      <section className="card card--flush rx__preview" aria-labelledby="rx-p">
        <div className="chead">
          <div className="chead__text">
            <h2 id="rx-p">{set.label} · pratinjau</h2>
            <p>
              {r.label} · {team === "all" ? "semua tim" : team} · {Math.min(8, rows.length)} pertama dari {num(rows.length)} baris
            </p>
          </div>
          <Pill tone={rows.length ? "good" : "plain"} dot={false}>
            {cols.length} kolom
          </Pill>
        </div>
        {rows.length && cols.length ? (
          <div className="table-wrap">
            <table className="table rx__table">
              <thead>
                <tr>
                  {cols.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 8).map((row, i) => (
                  <tr key={i}>
                    {idx.map((j, n) => (
                      <td key={n}>{row[j]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon="docSq" title={cols.length ? "Tidak ada data di rentang ini" : "Pilih minimal satu kolom"} body={cols.length ? "Coba rentang lebih panjang atau tim lain." : "Centang kolom yang ingin dimasukkan ke CSV."}>
            {cols.length ? (
              <button type="button" className="btn btn--sm" onClick={() => setQuery({ r: "last90", team: null })}>
                90 hari terakhir, semua tim
              </button>
            ) : (
              <button type="button" className="btn btn--sm" onClick={() => setQuery({ cols: null })}>
                Semua kolom
              </button>
            )}
          </Empty>
        )}
      </section>
    </div>
  );
}

export default function ReportsView({ sub, params }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  const r = range();
  return (
    <div className="page reports" ref={ref}>
      <PageHead title="Laporan" sub={`${r.label} · ${S.view.team === "all" ? "semua tim" : S.view.team} · sejak ${fmtDate(r.from)}`} />
      <SubTabs page="reports" sub={sub} />
      <TabView
        page="reports"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".card"));
          fadeIn(qsa(root, "tbody tr, .mini li, .hbars__row, .dprod__legend li"), { delay: 0.25 });
        }}
      >
        {sub === "productivity" ? <Productivity /> : sub === "export" ? <Export /> : <Hours open={params[0]} />}
      </TabView>
    </div>
  );
}

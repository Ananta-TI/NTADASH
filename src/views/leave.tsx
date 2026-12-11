"use client";

import { useLayoutEffect, useRef } from "react";
import type { ViewProps } from ".";
import { annualUsed, deleteLeave, leaveDays, person, reviewLeave, S, TEAMS, teamPeople, useData } from "@/kit/data";
import { ago, fmtDate, stLabel } from "@/kit/format";
import { openRequestLeave } from "@/kit/forms";
import { Icon } from "@/kit/icon";
import { openDrawer, toast } from "@/kit/layers";
import { bump, dur, fadeIn, gsap, qsa, reduced, revealCards } from "@/kit/motion";
import { useQuery } from "@/kit/router";
import { DAY, isWeekend, startOfDay, TODAY } from "@/kit/time";
import type { Leave } from "@/kit/types";
import { Avatar, CountUp, Empty, Meter, PageHead, Pill, Seg, SubTabs, TabView, usePlay, type Tone } from "@/kit/ui";

const KIND_TONE: Record<string, Tone> = { "Tahunan": "info", "Sakit": "warn", "Pribadi": "accent", "Melahirkan": "good", "Tanpa gaji": "plain" };
const STATUS_TONE: Record<string, Tone> = { pending: "warn", approved: "good", declined: "bad" };
const span = (l: Leave) => `${fmtDate(l.from)}${startOfDay(l.to) > startOfDay(l.from) ? ` – ${fmtDate(l.to)}` : ""}`;
const pendingAnnual = (id: string) => S.leave.filter((l) => l.person === id && l.kind === "Tahunan" && l.status === "pending").reduce((a, l) => a + leaveDays(l), 0);
const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};
const days = (n: number) => `${Math.round(n)} hari`;

function Balance() {
  useData();
  const used = annualUsed(S.me);
  const pend = pendingAnnual(S.me);
  const left = Math.max(0, 22 - used - pend);
  return (
    <section className="card lvbal" aria-label="Sisa cuti Anda">
      <div className="lvbal__fig">
        <small>Jatah</small>
        <b>22 hari</b>
      </div>
      <div className="lvbal__fig">
        <small>Terpakai</small>
        <CountUp value={used} format={days} />
      </div>
      <div className="lvbal__fig">
        <small>Menunggu</small>
        <CountUp value={pend} format={days} />
      </div>
      <div className="lvbal__fig lvbal__left">
        <small>Sisa tahun ini</small>
        <CountUp value={left} format={days} />
        <Meter value={used + pend} max={22} label="Cuti tahunan terpakai" />
      </div>
    </section>
  );
}

function Requests() {
  useData();
  const [st, setSt] = useQuery("st", "pending");
  const [team, setTeam] = useQuery("team", "all");
  const list = S.leave.filter((l) => l.status === st && (team === "all" || person(l.person)?.team === team)).sort((a, b) => (st === "pending" ? a.from - b.from : b.from - a.from));
  const count = (s: string) => S.leave.filter((l) => l.status === s).length;
  const decide = (l: Leave, ok: boolean, el: HTMLElement) => {
    bump(el);
    const row = el.closest(".lvreq");
    const go = () => {
      const undo = reviewLeave(l.id, ok);
      toast(`${person(l.person)!.name.split(" ")[0]}: cuti ${l.kind.toLowerCase()} ${ok ? "disetujui" : "ditolak"}`, { undo: undo ?? undefined });
    };
    if (row && !reduced()) gsap.to(row, { opacity: 0, x: ok ? 24 : -24, duration: 0.3, ease: "power2.in", onComplete: go });
    else go();
  };
  return (
    <>
      <Balance />
      <section className="card card--flush">
        <div className="tablehead toolbar">
          <Seg
            label="Status"
            value={st}
            onChange={setSt}
            options={[
              { id: "pending", label: `Menunggu · ${count("pending")}` },
              { id: "approved", label: `Disetujui · ${count("approved")}` },
              { id: "declined", label: `Ditolak · ${count("declined")}` },
            ]}
          />
          <select className="select select--sm toolbar__end" aria-label="Tim" value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="all">Semua tim</option>
            {TEAMS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        {list.length ? (
          <ul className="lvlist">
            {list.map((l) => {
              const p = person(l.person)!;
              const mine = l.person === S.me;
              const n = leaveDays(l);
              return (
                <li key={l.id} className="lvreq">
                  <span className="cell lvreq__who">
                    <Avatar name={p.name} photo={p.photo} />
                    <span className="cell__text">
                      <b>{p.name}</b>
                      <small>
                        {p.role} · {p.team}
                      </small>
                    </span>
                  </span>
                  <span className="lvreq__what">
                    <Pill tone={KIND_TONE[l.kind]} dot={false}>
                      {l.kind}
                    </Pill>
                    <span className="cell__text">
                      <b>{span(l)}</b>
                      <small>
                        {n} hari kerja · diajukan {ago(l.asked)}
                      </small>
                    </span>
                  </span>
                  <span className="lvreq__note muted">{l.note ? `“${l.note}”` : "—"}</span>
                  <span className="lvreq__act">
                    {l.status === "pending" ? (
                      <>
                        <button type="button" className="btn btn--sm btn--primary" onClick={(e) => decide(l, true, e.currentTarget)}>
                          <Icon name="check" />
                          Setujui
                        </button>
                        <button type="button" className="btn btn--sm" onClick={(e) => decide(l, false, e.currentTarget)}>
                          <Icon name="close" />
                          Tolak
                        </button>
                      </>
                    ) : (
                      <Pill tone={STATUS_TONE[l.status]} dot={false}>
                        {stLabel(l.status)}
                      </Pill>
                    )}
                    {mine && l.from > TODAY && (
                      <button type="button" className="btn btn--sm btn--ghost" onClick={() => toast("Pengajuan ditarik", { undo: deleteLeave(l.id) ?? undefined })}>
                        Tarik
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty icon="umbrella" title={st === "pending" ? "Tidak ada yang menunggu" : `Tidak ada pengajuan ${stLabel(st).toLowerCase()}`} body={st === "pending" ? "Semua pengajuan sudah diputuskan." : "Coba tim lain."} />
        )}
      </section>
    </>
  );
}

const outOn = (t: number) => S.leave.filter((l) => l.status !== "declined" && startOfDay(l.from) <= t && startOfDay(l.to) >= t && !isWeekend(t));
function openDay(t: number) {
  openDrawer({
    title: new Date(t).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" }),
    sub: S.holidays.find((h) => h.t === t)?.name ?? (isWeekend(t) ? "Akhir pekan" : undefined),
    body: () => {
      const out = outOn(t);
      return out.length ? (
        <ul className="mini">
          {out.map((l) => {
            const p = person(l.person)!;
            return (
              <li key={l.id}>
                <Avatar name={p.name} photo={p.photo} />
                <span className="cell__text">
                  <b>{p.name}</b>
                  <small>
                    {l.kind} · {span(l)}
                  </small>
                </span>
                <Pill tone={STATUS_TONE[l.status]} dot={false}>
                  {l.status === "pending" ? "Menunggu" : "Disetujui"}
                </Pill>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty icon="users" title="Semua hadir" body="Tidak ada yang cuti di hari ini." />
      );
    },
  });
}

function Calendar() {
  useData();
  const [mq, setM] = useQuery("m", "0");
  const off = Math.max(-6, Math.min(12, Number(mq) || 0));
  const t0 = new Date(TODAY);
  const first = new Date(t0.getFullYear(), t0.getMonth() + off, 1).getTime();
  const lead = (new Date(first).getDay() + 6) % 7;
  const n = new Date(new Date(first).getFullYear(), new Date(first).getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + n) / 7) * 7 }, (_, i) => addDays(first, i - lead));
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!grid.current || reduced()) return;
    gsap.fromTo(grid.current.querySelectorAll(".lvcal__day"), { opacity: 0 }, { opacity: 1, duration: dur(0.4), stagger: { each: dur(0.008), grid: "auto", from: "start" }, delay: dur(0.2), clearProps: "opacity" });
  }, [off]);
  const month = new Date(first).getMonth();
  const offCount = new Set(cells.filter((t) => new Date(t).getMonth() === month).flatMap((t) => outOn(t).map((l) => l.person))).size;
  return (
    <section className="card lvcal" aria-labelledby="lc-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="lc-t">{new Date(first).toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</h2>
          <p>
            {offCount} orang cuti bulan ini
          </p>
        </div>
        <span className="btnrow">
          {off !== 0 && (
            <button type="button" className="btn btn--sm" onClick={() => setM("0")}>
              Hari ini
            </button>
          )}
          <button
            type="button"
            className="ibtn ibtn--sm"
            aria-label="Bulan sebelumnya"
            disabled={off <= -6}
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
            disabled={off >= 12}
            onClick={(e) => {
              bump(e.currentTarget);
              setM(String(off + 1));
            }}
          >
            <Icon name="chevR" />
          </button>
        </span>
      </div>
      <div className="lvcal__grid" ref={grid}>
        {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
          <span key={d} className="lvcal__wd">
            {d}
          </span>
        ))}
        {cells.map((t) => {
          const out = outOn(t);
          const hol = S.holidays.find((h) => h.t === t);
          return (
            <button
              key={t}
              type="button"
              className={`lvcal__day${new Date(t).getMonth() === month ? "" : " is-other"}${t === TODAY ? " is-today" : ""}${isWeekend(t) ? " is-wknd" : ""}${hol ? " is-hol" : ""}`}
              aria-label={`${new Date(t).toDateString()}: ${hol ? `${hol.name}, ` : ""}${out.length} off`}
              onClick={() => openDay(t)}
            >
              <span className="lvcal__n">{new Date(t).getDate()}</span>
              {hol && <span className="lvcal__hol">{hol.name}</span>}
              {out.length > 0 && (
                <span className="lvcal__out">
                  <span className="avstack">
                    {out.slice(0, 3).map((l) => {
                      const p = person(l.person)!;
                      return <Avatar key={l.id} name={p.name} photo={p.photo} size="sm" />;
                    })}
                  </span>
                  {out.length > 3 && <small>+{out.length - 3}</small>}
                  {out.some((l) => l.status === "pending") && <i className="lvcal__pend" title="Termasuk pengajuan yang menunggu" />}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="lvcal__key muted">
        <i className="lvcal__pend" /> termasuk pengajuan menunggu · klik sebuah hari untuk melihat siapa yang cuti
      </p>
    </section>
  );
}

function Holidays() {
  useData();
  const [team, setTeam] = useQuery("team", "all");
  const next = S.holidays.filter((h) => h.t >= TODAY).sort((a, b) => a.t - b.t);
  const past = S.holidays.filter((h) => h.t < TODAY).sort((a, b) => b.t - a.t);
  const ppl = teamPeople(team);
  const inDays = (t: number) => Math.round((t - TODAY) / DAY);
  return (
    <div className="lvhol">
      <section className="card lvhol__list" aria-labelledby="hl-t">
        <div className="chead">
          <div className="chead__text">
            <h2 id="hl-t">Hari libur nasional</h2>
            <p>Indonesia, ditambah hari libur kantor NTADASH Pekanbaru</p>
          </div>
        </div>
        <ul className="mini">
          {next.map((h, i) => (
            <li key={h.id} className={i === 0 ? "is-next" : ""}>
              <span className="lvhol__date">
                <b>{new Date(h.t).getDate()}</b>
                <small>{new Date(h.t).toLocaleDateString("id-ID", { month: "short" })}</small>
              </span>
              <span className="cell__text">
                <b>
                  {h.name}
                  {h.half && <span className="tag">Setengah hari</span>}
                </b>
                <small>{new Date(h.t).toLocaleDateString("id-ID", { weekday: "long" })}, {new Date(h.t).getFullYear()}</small>
              </span>
              <span className="lvhol__in">{inDays(h.t) === 0 ? "Hari ini" : inDays(h.t) === 1 ? "Besok" : `${inDays(h.t)} hari lagi`}</span>
            </li>
          ))}
          {past.slice(0, 3).map((h) => (
            <li key={h.id} className="is-past">
              <span className="lvhol__date">
                <b>{new Date(h.t).getDate()}</b>
                <small>{new Date(h.t).toLocaleDateString("id-ID", { month: "short" })}</small>
              </span>
              <span className="cell__text">
                <b>{h.name}</b>
                <small>Sudah lewat</small>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="card card--flush lvhol__bal" aria-labelledby="hb-t">
        <div className="tablehead toolbar">
          <div className="chead__text">
            <h2 className="lvtitle" id="hb-t">
              Saldo cuti tahunan
            </h2>
            <p className="muted">22 hari per tahun untuk setiap karyawan, {new Date(TODAY).getFullYear()}</p>
          </div>
          <select className="select select--sm toolbar__end" aria-label="Tim" value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="all">Semua tim</option>
            {TEAMS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        {ppl.length ? (
          <div className="table-wrap">
            <table className="table table--cards">
              <thead>
                <tr>
                  <th>Karyawan</th>
                  <th className="r">Terpakai</th>
                  <th className="r" data-hide-phone>
                    Menunggu
                  </th>
                  <th>Sisa</th>
                </tr>
              </thead>
              <tbody>
                {ppl.map((p) => {
                  const used = annualUsed(p.id);
                  const pend = pendingAnnual(p.id);
                  const left = 22 - used - pend;
                  return (
                    <tr key={p.id}>
                      <td>
                        <span className="cell">
                          <Avatar name={p.name} photo={p.photo} size="sm" />
                          <span className="cell__text">
                            <b>{p.name}</b>
                            <small>{p.team}</small>
                          </span>
                        </span>
                      </td>
                      <td className="r">
                        <b>{used}</b>
                      </td>
                      <td className="r" data-hide-phone>
                        {pend || "—"}
                      </td>
                      <td>
                        <span className="lvleft">
                          <Meter value={used + pend} max={22} tone={left < 4 ? "warn" : undefined} label={`${p.name}: sisa ${left} hari`} />
                          <b>{left}d</b>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Tidak ada orang di tim ini" />
        )}
      </section>
    </div>
  );
}

export default function LeaveView({ sub }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  const waiting = S.leave.filter((l) => l.status === "pending").length;
  const out = outOn(TODAY).filter((l) => l.status === "approved").length;
  return (
    <div className="page lvpage" ref={ref}>
      <PageHead title="Cuti & Hari Libur" sub={`${waiting} pengajuan menunggu · ${out} tidak masuk hari ini`}>
        <button type="button" className="btn btn--primary magnetic" onClick={() => openRequestLeave()}>
          <Icon name="umbrella" />
          Ajukan cuti
        </button>
      </PageHead>
      <SubTabs page="leave" sub={sub} counts={{ requests: waiting }} />
      <TabView
        page="leave"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".card"));
          fadeIn(qsa(root, ".lvreq, tbody tr, .mini li"));
        }}
      >
        {sub === "calendar" ? <Calendar /> : sub === "holidays" ? <Holidays /> : <Requests />}
      </TabView>
    </div>
  );
}

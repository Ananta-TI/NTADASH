"use client";

import { useLayoutEffect, useRef, type MouseEvent as RMouseEvent } from "react";
import type { ViewProps } from ".";
import { assignAsset, bookDesk, cancelBooking, mark, person, releaseDesk, S, setAssetStatus, useData } from "@/kit/data";
import { eur0, eur2, fmtDate, fmtMins, hm, stLabel } from "@/kit/format";
import { openBookRoom } from "@/kit/forms";
import { Icon, type IconName } from "@/kit/icon";
import { openDrawer, toast } from "@/kit/layers";
import { bump, dur, fadeIn, gsap, popIn, qsa, revealCards, whenSeen } from "@/kit/motion";
import { navigate, useQuery, withSearch } from "@/kit/router";
import { DAY, now, TODAY } from "@/kit/time";
import type { Desk } from "@/kit/types";
import { Avatar, CountUp, Empty, Meter, PageHead, Pill, SearchInput, Seg, SubTabs, TabView, useDrawerParam, useNow, usePlay, type Tone } from "@/kit/ui";

const T = 119;
const ZONES = [
  { id: "North", label: "Area Utara", cols: 4, note: "Desain · sisi jendela" },
  { id: "South", label: "Area Selatan", cols: 5, note: "Teknologi" },
  { id: "Quiet", label: "Ruang tenang", cols: 4, note: "Tanpa telepon, untuk kerja fokus" },
];
const int = (n: number) => String(Math.round(n));

function DeskTile({ d }: { d: Desk }) {
  const me = S.me;
  const who = person(d.fixed ?? d.booked);
  const mine = d.booked === me || d.fixed === me;
  const free = !who;
  const away = !!(who && d.fixed && !["P", "L"].includes(mark(who.id, T)));
  const click = (el: HTMLElement) => {
    bump(el);
    if (free) {
      if (bookDesk(d.id)) {
        toast(`Meja ${d.id} milik Anda hari ini`);
        requestAnimationFrame(() => popIn(document.querySelector(`[data-desk="${d.id}"]`), { from: 0.8 }));
      }
    } else if (d.booked === me) {
      releaseDesk(d.id);
      toast(`Meja ${d.id} dilepas`, { undo: () => bookDesk(d.id) });
    } else toast(d.fixed ? `${who!.name.split(" ")[0]}: meja tetap${away ? " · tidak masuk hari ini" : ""}` : `Dipesan ${who!.name.split(" ")[0]} untuk hari ini`);
  };
  return (
    <button
      type="button"
      data-desk={d.id}
      className={`desk${free ? " is-free" : ""}${mine ? " is-mine" : ""}${d.fixed ? " is-fixed" : ""}${away ? " is-away" : ""}`}
      style={{ gridColumn: d.x + 1, gridRow: d.y + 1 }}
      aria-label={`Meja ${d.id}: ${free ? "kosong, pesan" : mine ? "milik Anda hari ini, klik untuk melepas" : `${d.fixed ? "meja tetap" : "dipesan oleh"} ${who!.name}`}`}
      onClick={(e) => click(e.currentTarget)}
    >
      <span className="desk__id">{d.id}</span>
      {free ? (
        <span className="desk__free">
          <Icon name="plus" />
          Pesan
        </span>
      ) : (
        <span className="desk__who">
          <Avatar name={who!.name} photo={who!.photo} size="sm" />
          <small>{mine ? "Anda" : who!.name.split(" ")[0]}</small>
        </span>
      )}
      <i className="desk__top" aria-hidden="true" />
    </button>
  );
}

function Desks() {
  useData();
  const [zone, setZone] = useQuery("zone", "all");
  const zones = ZONES.filter((z) => zone === "all" || z.id === zone);
  const desks = S.desks.filter((d) => zone === "all" || d.zone === zone);
  const taken = desks.filter((d) => d.fixed || d.booked).length;
  const mine = S.desks.find((d) => d.booked === S.me || d.fixed === S.me);
  const homeless = S.people.filter((p) => p.place === "Kantor" && ["P", "L"].includes(mark(p.id, T))).filter((p) => !S.desks.some((d) => d.fixed === p.id || d.booked === p.id));
  return (
    <div className="desks">
      <div className="desks__floor">
        <div className="toolbar">
          <Seg label="Zona" value={zone} onChange={setZone} options={[{ id: "all", label: "Semua zona" }, ...ZONES.map((z) => ({ id: z.id, label: ZN[z.id] }))]} />
          <span className="desks__key toolbar__end">
            <i className="desk-k desk-k--free" />
            Kosong
            <i className="desk-k desk-k--taken" />
            Terisi
            <i className="desk-k desk-k--mine" />
            Milik Anda
          </span>
        </div>
        {zones.map((z) => (
          <section key={z.id} className="card zone" aria-labelledby={`z-${z.id}`}>
            <div className="chead">
              <div className="chead__text">
                <h2 id={`z-${z.id}`}>{z.label}</h2>
                <p>{z.note}</p>
              </div>
              <span className="muted zone__count">{S.desks.filter((d) => d.zone === z.id && !d.fixed && !d.booked).length} kosong</span>
            </div>
            <div className="zone__grid" style={{ "--cols": z.cols } as React.CSSProperties}>
              {S.desks
                .filter((d) => d.zone === z.id)
                .map((d) => (
                  <DeskTile key={d.id} d={d} />
                ))}
            </div>
          </section>
        ))}
      </div>
      <aside className="desks__side">
        <section className="card occ" aria-labelledby="oc-t">
          <div className="chead">
            <div className="chead__text">
              <h2 id="oc-t">Keterisian</h2>
              <p>{zone === "all" ? "Seluruh lantai" : `Zona ${ZN[zone]}`} · hari ini</p>
            </div>
          </div>
          <span className="occ__fig">
            <CountUp value={taken} format={int} />
            <small>dari {desks.length} meja terisi</small>
          </span>
          <Meter value={taken} max={desks.length} label="Meja terisi" />
          <div className="occ__me">
            {mine ? (
              <>
                <span className="occ__chip">{mine.id}</span>
                <span className="cell__text">
                  <b>Meja Anda hari ini</b>
                  <small>
                    Zona {ZN[mine.zone]}{mine.fixed ? " · meja tetap" : ""}
                  </small>
                </span>
                {mine.booked === S.me && (
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      releaseDesk(mine.id);
                      toast(`Meja ${mine.id} dilepas`, { undo: () => bookDesk(mine.id) });
                    }}
                  >
                    Lepas
                  </button>
                )}
              </>
            ) : (
              <>
                <span className="occ__chip is-none">
                  <Icon name="desk" />
                </span>
                <span className="cell__text">
                  <b>Belum ada meja</b>
                  <small>Pilih meja kosong di denah</small>
                </span>
              </>
            )}
          </div>
        </section>
        <section className="card" aria-labelledby="nd-t">
          <div className="chead">
            <div className="chead__text">
              <h2 id="nd-t">Hadir tanpa meja</h2>
              <p>{homeless.length} di kantor hari ini</p>
            </div>
          </div>
          {homeless.length ? (
            <ul className="mini">
              {homeless.map((p) => (
                <li key={p.id}>
                  <Avatar name={p.name} photo={p.photo} size="sm" />
                  <span className="cell__text">
                    <b>{p.name}</b>
                    <small>{p.role}</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Semua orang di kantor sudah punya meja.</p>
          )}
        </section>
      </aside>
    </div>
  );
}

const R0 = 480;
const R1 = 1140;
const at = (m: number) => ((Math.max(R0, Math.min(R1, m)) - R0) / (R1 - R0)) * 100;
const minOf = (t: number) => {
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes();
};

function openBooking(id: string) {
  const b0 = S.bookings.find((b) => b.id === id);
  if (!b0) return;
  const room = S.rooms.find((r) => r.id === b0.room)!;
  openDrawer({
    title: b0.title,
    sub: `${room.name} · ${fmtDate(b0.start)}, ${hm(minOf(b0.start))}–${hm(minOf(b0.start) + b0.mins)}`,
    body: (close) => {
      const b = S.bookings.find((x) => x.id === id);
      if (!b) return <Empty icon="calendar" title="Pemesanan dibatalkan" />;
      const by = person(b.by)!;
      return (
        <>
          <dl className="facts">
            <div>
              <dt>Ruangan</dt>
              <dd>{room.name}</dd>
            </div>
            <div>
              <dt>Durasi</dt>
              <dd>{fmtMins(b.mins)}</dd>
            </div>
            <div>
              <dt>Kursi</dt>
              <dd>{room.seats}</dd>
            </div>
            <div>
              <dt>Lantai</dt>
              <dd>{room.floor}</dd>
            </div>
          </dl>
          <div className="dsec">
            <h3>Dipesan oleh</h3>
            <span className="cell">
              <Avatar name={by.name} photo={by.photo} />
              <span className="cell__text">
                <b>{by.name}</b>
                <small>{by.role}</small>
              </span>
            </span>
          </div>
          <div className="dsec">
            <h3>Di dalam ruangan</h3>
            <div className="chips">
              {room.kit.map((k) => (
                <span key={k} className="chip">
                  {k}
                </span>
              ))}
            </div>
          </div>
          <div className="formfoot">
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                const undo = cancelBooking(b.id);
                close();
                toast(`${b.title} dibatalkan`, { undo: undo ?? undefined });
              }}
            >
              <Icon name="trash" />
              Batalkan pemesanan
            </button>
          </div>
        </>
      );
    },
  });
}

function Rooms() {
  useData();
  useNow(6e4);
  const [day, setDay] = useQuery("day", "today");
  const d0 = day === "today" ? TODAY : TODAY + DAY;
  const list = S.bookings.filter((b) => b.start >= d0 && b.start < d0 + 864e5);
  const nowM = minOf(now());
  const plot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bars = plot.current ? [...plot.current.querySelectorAll(".rb")] : [];
    whenSeen(plot.current, () => gsap.fromTo(bars, { scaleX: 0 }, { scaleX: 1, duration: dur(0.8), ease: "expo.out", stagger: dur(0.05), delay: dur(0.2), clearProps: "transform" }));
  }, [day]);
  useLayoutEffect(() => {
    const el = plot.current;
    const sc = el?.parentElement;
    if (!el || !sc || sc.scrollWidth <= sc.clientWidth + 1) return;
    const track = el.querySelector<HTMLElement>(".rooms__track");
    if (!track) return;
    const x = track.offsetLeft + (track.offsetWidth * at(day === "today" ? nowM : 540)) / 100;
    sc.scrollLeft = Math.max(0, x - 150 - sc.clientWidth * 0.18);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);
  const pick = (room: string, e: RMouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest(".rb")) return;
    const r = e.currentTarget.getBoundingClientRect();
    const m = Math.floor((R0 + ((e.clientX - r.left) / r.width) * (R1 - R0)) / 15) * 15;
    if (day === "today" && m + 15 < nowM) {
      toast("Waktu itu sudah lewat — pilih slot berikutnya", { warn: true });
      return;
    }
    openBookRoom({ room, start: `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}` });
  };
  return (
    <section className="card rooms" aria-labelledby="rm-t">
      <div className="chead">
        <div className="chead__text">
          <h2 id="rm-t">Ruang rapat</h2>
          <p>
            {list.length} pemesanan · klik area kosong untuk memesan
          </p>
        </div>
        <Seg
          label="Hari"
          value={day}
          onChange={setDay}
          options={[
            { id: "today", label: "Hari ini" },
            { id: "tomorrow", label: "Besok" },
          ]}
        />
        <button type="button" className="btn btn--primary btn--sm magnetic" onClick={() => openBookRoom()}>
          <Icon name="plus" />
          Pesan ruangan
        </button>
      </div>
      <div className="rooms__scroll">
        <div className="rooms__plot" ref={plot}>
          <span className="rooms__corner" aria-hidden="true" />
          <div className="rooms__axis" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => 8 + i).map((h) => (
              <span key={h} style={{ left: `${at(h * 60)}%` }}>
                {h}:00
              </span>
            ))}
          </div>
          {S.rooms.map((room) => {
            const bs = list.filter((b) => b.room === room.id).sort((a, b) => a.start - b.start);
            const busy = day === "today" && bs.some((b) => minOf(b.start) <= nowM && nowM < minOf(b.start) + b.mins);
            return (
              <div key={room.id} className="rooms__row">
                <span className="rooms__name">
                  <b>{room.name}</b>
                  <small>
                    {room.seats} kursi · <span className={busy ? "bad" : "good"}>{busy ? "sedang dipakai" : "kosong sekarang"}</span>
                  </small>
                </span>
                <div className="rooms__track" onClick={(e) => pick(room.id, e)} role="group" aria-label={`Jadwal ${room.name}`}>
                  {day === "today" && nowM >= R0 && nowM <= R1 && <i className="rooms__now" style={{ left: `${at(nowM)}%` }} aria-hidden="true" />}
                  {day === "today" && <i className="rooms__past" style={{ width: `${at(nowM)}%` }} aria-hidden="true" />}
                  {bs.map((b) => {
                    const s = minOf(b.start);
                    const by = person(b.by)!;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`rb${day === "today" && s + b.mins <= nowM ? " is-past" : ""}${b.by === S.me ? " is-mine" : ""}`}
                        style={{ left: `${at(s)}%`, width: `${at(s + b.mins) - at(s)}%` }}
                        aria-label={`${b.title}, ${hm(s)} selama ${fmtMins(b.mins)}, dipesan oleh ${by.name}`}
                        onClick={() => openBooking(b.id)}
                      >
                        <b>{b.title}</b>
                        <small>
                          {hm(s)} · {by.name.split(" ")[0]}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {!list.length && <p className="muted rooms__empty">Belum ada pemesanan {day === "today" ? "hari ini" : "besok"} — semua ruangan kosong.</p>}
    </section>
  );
}

const ZN: Record<string, string> = { North: "Utara", South: "Selatan", Quiet: "Tenang" };
const KINDS = ["Laptop", "Monitor", "Ponsel", "Tablet", "Headset", "Kamera"];
const ASSET_TONE: Record<string, Tone> = { "in use": "good", spare: "plain", repair: "warn" };
const KIND_ICON: Record<string, IconName> = { Laptop: "laptop2", Monitor: "monitor", "Ponsel": "phone", Tablet: "tablet", Headset: "headphones", "Kamera": "camera" };

function assetDrawer(id: string) {
  const a0 = S.assets.find((a) => a.id === id);
  if (!a0) return null;
  return {
    title: a0.name,
    sub: `${a0.tag} · ${a0.kind}`,
    body: () => {
      const a = S.assets.find((x) => x.id === id)!;
      const holder = person(a.holder);
      return (
        <>
          <dl className="facts">
            <div>
              <dt>Status</dt>
              <dd>
                <Pill tone={ASSET_TONE[a.status]} dot={false}>
                  {stLabel(a.status)}
                </Pill>
              </dd>
            </div>
            <div>
              <dt>Nilai</dt>
              <dd>{eur2(a.value)}</dd>
            </div>
            <div>
              <dt>Dibeli</dt>
              <dd>{fmtDate(a.bought, true)}</dd>
            </div>
            <div>
              <dt>Usia</dt>
              <dd>{Math.round((TODAY - a.bought) / DAY / 30)} bulan</dd>
            </div>
          </dl>
          <div className="dsec">
            <h3>Dipegang</h3>
            {holder ? (
              <span className="cell">
                <Avatar name={holder.name} photo={holder.photo} />
                <span className="cell__text">
                  <b>{holder.name}</b>
                  <small>{holder.role}</small>
                </span>
              </span>
            ) : (
              <p className="muted">Tidak ada — tersimpan di gudang.</p>
            )}
          </div>
          <div className="dsec">
            <h3>Serahkan ke</h3>
            <div className="addrow">
              <select className="select" id="as-h" aria-label="Serahkan ke" defaultValue={a.holder ?? ""}>
                {!a.holder && <option value="">Pilih orang…</option>}
                {S.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  const to = (document.getElementById("as-h") as HTMLSelectElement).value;
                  if (!to) {
                    toast("Pilih orangnya dulu", { warn: true });
                    return;
                  }
                  const was = a.holder;
                  assignAsset(a.id, to);
                  toast(`${a.tag} sekarang dipegang ${person(to)!.name.split(" ")[0]}`, { undo: () => assignAsset(a.id, was) });
                }}
              >
                Serahkan
              </button>
            </div>
          </div>
          <div className="dsec">
            <h3>Status</h3>
            <div className="btnrow btnrow--x">
              <button
                type="button"
                className="btn"
                disabled={a.status === "repair"}
                onClick={() => {
                  const was = { h: a.holder, s: a.status };
                  setAssetStatus(a.id, "repair");
                  toast(`${a.tag} dikirim untuk diperbaiki`, {
                    undo: () => {
                      assignAsset(a.id, was.h);
                      setAssetStatus(a.id, was.s);
                      if (was.h) assignAsset(a.id, was.h);
                    },
                  });
                }}
              >
                <Icon name="hammer" />
                Kirim untuk diperbaiki
              </button>
              <button
                type="button"
                className="btn"
                disabled={a.status === "spare"}
                onClick={() => {
                  const was = a.holder;
                  setAssetStatus(a.id, "spare");
                  toast(`${a.tag} kembali ke gudang`, { undo: () => assignAsset(a.id, was) });
                }}
              >
                <Icon name="box" />
                Tandai cadangan
              </button>
            </div>
          </div>
        </>
      );
    },
  };
}

function Equipment({ id }: { id?: string }) {
  useData();
  const [q, setQ] = useQuery("q", "");
  const [kind, setKind] = useQuery("kind", "all");
  const [st, setSt] = useQuery("st", "all");
  const [sort, setSort] = useQuery("sort", "name");
  const [order, setOrder] = useQuery("order", "asc");
  useDrawerParam(id, "office/equipment", assetDrawer);
  const all = S.assets;
  const list = all
    .filter((a) => (kind === "all" || a.kind === kind) && (st === "all" || a.status === st) && (!q || `${a.name} ${a.tag} ${person(a.holder)?.name ?? ""}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => {
      const c =
        sort === "value"
          ? a.value - b.value
          : sort === "bought"
            ? a.bought - b.bought
            : sort === "holder"
              ? (person(a.holder)?.name ?? "~").localeCompare(person(b.holder)?.name ?? "~")
              : a.name.localeCompare(b.name) || a.tag.localeCompare(b.tag);
      return order === "asc" ? c : -c;
    });
  const th = (k: string, label: string, cls = "") => (
    <th className={cls} aria-sort={sort === k ? (order === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        className="sortbtn"
        onClick={() => {
          if (sort === k) setOrder(order === "asc" ? "desc" : "asc");
          else {
            setSort(k);
            setOrder(k === "value" || k === "bought" ? "desc" : "asc");
          }
        }}
      >
        {label}
        {sort === k && <Icon name={order === "asc" ? "up" : "down"} size="sm" />}
      </button>
    </th>
  );
  const count = (s: string) => all.filter((a) => a.status === s).length;
  const open = (aid: string) => navigate(withSearch(`office/equipment/${aid}`));
  return (
    <>
      <div className="eqstats">
        <div className="card eqstat">
          <small>Dipakai</small>
          <CountUp value={count("in use")} format={int} />
        </div>
        <div className="card eqstat">
          <small>Cadangan</small>
          <CountUp value={count("spare")} format={int} />
        </div>
        <div className="card eqstat">
          <small>Diperbaiki</small>
          <CountUp value={count("repair")} format={int} />
        </div>
        <div className="card eqstat">
          <small>Total nilai</small>
          <CountUp value={all.reduce((s, a) => s + a.value, 0)} format={eur0} />
        </div>
      </div>
      <section className="card card--flush">
        <div className="tablehead toolbar">
          <span className="toolbar__search tablehead__search">
            <SearchInput value={q} onChange={setQ} placeholder="Cari nama, tag, atau orang" />
          </span>
          <select className="select select--sm" aria-label="Jenis" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">Semua jenis</option>
            {KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <Seg
            label="Status"
            value={st}
            onChange={setSt}
            options={[
              { id: "all", label: "Semua" },
              { id: "in use", label: "Dipakai" },
              { id: "spare", label: "Cadangan" },
              { id: "repair", label: "Diperbaiki" },
            ]}
          />
        </div>
        {list.length ? (
          <div className="table-wrap">
            <table className="table table--cards">
              <thead>
                <tr>
                  {th("name", "Barang")}
                  {th("holder", "Dipegang")}
                  <th>Status</th>
                  {th("bought", "Dibeli", "col-hide")}
                  {th("value", "Nilai", "r")}
                </tr>
              </thead>
              <tbody>
                {list.map((a) => {
                  const h = person(a.holder);
                  return (
                    <tr key={a.id} className="is-click" tabIndex={0} onClick={() => open(a.id)} onKeyDown={(e) => e.key === "Enter" && open(a.id)}>
                      <td>
                        <span className="cell">
                          <span className="eq__ico">
                            <Icon name={KIND_ICON[a.kind]} />
                          </span>
                          <span className="cell__text">
                            <b>{a.name}</b>
                            <small>
                              {a.tag} · {a.kind}
                            </small>
                          </span>
                        </span>
                      </td>
                      <td>
                        {h ? (
                          <span className="cell">
                            <Avatar name={h.name} photo={h.photo} size="sm" />
                            <span className="cell__text">
                              <b>{h.name}</b>
                            </span>
                          </span>
                        ) : (
                          <span className="muted">Di gudang</span>
                        )}
                      </td>
                      <td>
                        <Pill tone={ASSET_TONE[a.status]} dot={false}>
                          {stLabel(a.status)}
                        </Pill>
                      </td>
                      <td className="col-hide muted" data-hide-phone>
                        {fmtDate(a.bought, true)}
                      </td>
                      <td className="r">
                        <b>{eur0(a.value)}</b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Tidak ada inventaris yang cocok" body="Coba jenis, status, atau pencarian lain.">
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setQ("");
                setKind("all");
                setSt("all");
              }}
            >
              Hapus filter
            </button>
          </Empty>
        )}
        <div className="tablefoot">
          <span className="muted">
            {list.length} dari {all.length} barang
          </span>
          <span className="muted">
            Nilai ditampilkan: <b>{eur0(list.reduce((s, a) => s + a.value, 0))}</b>
          </span>
        </div>
      </section>
    </>
  );
}

export default function OfficeView({ sub, params }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  const free = S.desks.filter((d) => !d.fixed && !d.booked).length;
  const today = S.bookings.filter((b) => b.start >= TODAY && b.start < TODAY + 864e5).length;
  return (
    <div className="page ofpage" ref={ref}>
      <PageHead title="Manajemen Kantor" sub={`${free} meja kosong · ${today} pemesanan ruang hari ini · ${S.assets.filter((a) => a.status === "repair").length} sedang diperbaiki`} />
      <SubTabs page="office" sub={sub} />
      <TabView
        page="office"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".card"));
          fadeIn(qsa(root, "tbody tr, .desk, .rooms__row, .mini li"));
        }}
      >
        {sub === "rooms" ? <Rooms /> : sub === "equipment" ? <Equipment id={params[0]} /> : <Desks />}
      </TabView>
    </div>
  );
}

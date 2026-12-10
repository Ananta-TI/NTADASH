"use client";

import { useRef, useState } from "react";
import type { ViewProps } from ".";
import { BACKGROUNDS, backgroundOf, cssVars, DEFAULTS, getAppearance, HEX, lowContrast, normTint, PALETTES, presetOf, resetAppearance, saveAppearance, setAppearance, applyVars, type Appearance } from "@/kit/appearance";
import { MiniBars } from "@/kit/charts";
import { commit, person, project, resetData, S, STUDIO, useData } from "@/kit/data";
import { downloadCsv, EMAIL, exportEntries, failed } from "@/kit/forms";
import { Icon, Logo, type IconName } from "@/kit/icon";
import { confirmDialog, toast } from "@/kit/layers";
import { bump, fadeIn, qsa, revealCards } from "@/kit/motion";
import { Avatar, Field, invalid, PageHead, Pill, SubTabs, Switch, TabView, usePlay, type Errors } from "@/kit/ui";

function Profile() {
  useData();
  const me = person(S.me)!;
  const [f, set] = useState({ name: me.name, role: me.role, email: me.email, phone: me.phone });
  const [errs, setErrs] = useState<Errors>({});
  return (
    <section className="card setcard">
      <div className="profhead">
        <Avatar name={me.name} photo={me.photo} size="xl" />
        <div>
          <b>{me.name}</b>
          <small className="muted">
            {me.role} · {me.team} · {STUDIO.short}
          </small>
        </div>
      </div>
      <form
        className="formgrid"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const er = {
            "pf-n": f.name.trim().split(/\s+/).length >= 2 ? undefined : "Nama depan dan belakang.",
            "pf-e": EMAIL.test(f.email.trim()) ? undefined : "Format alamat email tidak valid.",
            "pf-c": /^[+\d][\d\s()-]{6,}$/.test(f.phone.trim()) ? undefined : "Nomor telepon seperti +62 812 3456 7890.",
          };
          setErrs(er);
          if (failed(e.currentTarget, er)) return;
          commit(() => {
            Object.assign(me, { name: f.name.trim(), role: f.role.trim(), email: f.email.trim(), phone: f.phone.trim() });
          });
          toast("Profil disimpan");
        }}
      >
        <Field id="pf-n" label="Nama lengkap" error={errs["pf-n"]}>
          <input className="input" {...invalid(errs, "pf-n")} value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} />
        </Field>
        <Field id="pf-r" label="Jabatan">
          <input className="input" id="pf-r" value={f.role} onChange={(e) => set({ ...f, role: e.target.value })} />
        </Field>
        <Field id="pf-e" label="Email kantor" error={errs["pf-e"]}>
          <input className="input" type="email" {...invalid(errs, "pf-e")} value={f.email} onChange={(e) => set({ ...f, email: e.target.value })} />
        </Field>
        <Field id="pf-c" label="Telepon" error={errs["pf-c"]}>
          <input className="input" type="tel" {...invalid(errs, "pf-c")} value={f.phone} onChange={(e) => set({ ...f, phone: e.target.value })} />
        </Field>
        <div className="formfoot span2">
          <button type="submit" className="btn btn--primary">
            Simpan profil
          </button>
        </div>
      </form>
    </section>
  );
}

function Workspace() {
  useData();
  const [f, set] = useState({
    name: STUDIO.name,
    email: STUDIO.email,
    phone: STUDIO.phone,
    vat: STUDIO.vat,
    city: STUDIO.city,
    day: String(S.work.day),
    week: S.work.week,
    idle: String(S.work.idle),
    rounding: String(S.work.rounding),
    overtime: S.work.overtime,
  });
  const [errs, setErrs] = useState<Errors>({});
  return (
    <section className="card setcard">
      <form
        className="formgrid"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const day = Number(f.day);
          const idle = Number(f.idle);
          const er = {
            "ws-n": f.name.trim().length >= 3 ? undefined : "Perusahaan perlu nama.",
            "ws-e": EMAIL.test(f.email.trim()) ? undefined : "Format alamat email tidak valid.",
            "ws-v": /^[\d.\-]{15,20}$/.test(f.vat.trim()) ? undefined : "Format NPWP seperti 01.234.567.8-216.000.",
            "ws-d": day >= 4 && day <= 12 ? undefined : "Antara 4 dan 12 jam.",
            "ws-i": idle >= 2 && idle <= 60 ? undefined : "Antara 2 dan 60 menit.",
          };
          setErrs(er);
          if (failed(e.currentTarget, er)) return;
          Object.assign(STUDIO, { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), vat: f.vat.trim(), city: f.city.trim() });
          commit((s) => {
            s.work = { day, week: f.week, idle, rounding: Number(f.rounding), overtime: f.overtime };
          });
          toast("Ruang kerja disimpan");
        }}
      >
        <Field id="ws-n" label="Nama badan usaha" error={errs["ws-n"]}>
          <input className="input" {...invalid(errs, "ws-n")} value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} />
        </Field>
        <Field id="ws-e" label="Email perusahaan" error={errs["ws-e"]} hint="Pengingat timesheet dikirim dari alamat ini">
          <input className="input" type="email" {...invalid(errs, "ws-e")} value={f.email} onChange={(e) => set({ ...f, email: e.target.value })} />
        </Field>
        <Field id="ws-p" label="Telepon">
          <input className="input" id="ws-p" type="tel" value={f.phone} onChange={(e) => set({ ...f, phone: e.target.value })} />
        </Field>
        <Field id="ws-v" label="NPWP" error={errs["ws-v"]}>
          <input className="input" {...invalid(errs, "ws-v")} value={f.vat} onChange={(e) => set({ ...f, vat: e.target.value })} />
        </Field>
        <Field id="ws-c" label="Alamat kantor" span>
          <input className="input" id="ws-c" value={f.city} onChange={(e) => set({ ...f, city: e.target.value })} />
        </Field>
        <Field id="ws-d" label="Hari kerja (jam)" error={errs["ws-d"]}>
          <input className="input" inputMode="numeric" {...invalid(errs, "ws-d")} value={f.day} onChange={(e) => set({ ...f, day: e.target.value })} />
        </Field>
        <Field id="ws-w" label="Minggu dimulai hari">
          <select className="select" id="ws-w" value={f.week} onChange={(e) => set({ ...f, week: e.target.value })}>
            <option>Senin</option>
            <option>Minggu</option>
          </select>
        </Field>
        <Field id="ws-i" label="Idle setelah (menit)" error={errs["ws-i"]} hint="Tanpa aktivitas keyboard atau mouse selama ini dihitung idle">
          <input className="input" inputMode="numeric" {...invalid(errs, "ws-i")} value={f.idle} onChange={(e) => set({ ...f, idle: e.target.value })} />
        </Field>
        <Field id="ws-r" label="Bulatkan timer ke">
          <select className="select" id="ws-r" value={f.rounding} onChange={(e) => set({ ...f, rounding: e.target.value })}>
            {[
              ["1", "menit terdekat"],
              ["5", "5 menit"],
              ["15", "15 menit"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <div className="field span2">
          <span>Lembur</span>
          <label className="checkline">
            <input type="checkbox" checked={f.overtime} onChange={(e) => set({ ...f, overtime: e.target.checked })} /> Tandai yang melebihi jam mingguannya
          </label>
        </div>
        <div className="formfoot span2">
          <button type="submit" className="btn btn--primary">
            Simpan ruang kerja
          </button>
        </div>
      </form>
    </section>
  );
}

const ALERTS: [keyof typeof S.prefs, string, string][] = [
  ["approvals", "Timesheet", "Saat seseorang mengajukan timesheet mingguan untuk disetujui"],
  ["late", "Absen terlambat", "Siapa pun yang masuk lebih dari 10 menit setelah shift dimulai"],
  ["leave", "Pengajuan cuti", "Pengajuan baru, dan saat pengajuan Anda diputuskan"],
  ["budget", "Anggaran proyek", "Proyek melewati 80% dan 100% dari jam anggarannya"],
  ["digest", "Ringkasan Senin", "Jam, kehadiran, dan tenggat minggu lalu, dikirim lewat email pukul 08.00"],
  ["sound", "Suara", "Bunyi lembut di setiap notifikasi"],
];
function Notifications() {
  useData();
  return (
    <section className="card setcard">
      {ALERTS.map(([k, label, sub]) => (
        <div key={k} className="row-set">
          <span className="row-set__text">
            <b>{label}</b>
            <small>{sub}</small>
          </span>
          <Switch
            checked={S.prefs[k]}
            label={label}
            onChange={(v) =>
              commit((s) => {
                s.prefs[k] = v;
              })
            }
          />
        </div>
      ))}
    </section>
  );
}

function Slider({ id, label, value, min, max, step, unit, onInput, onCommit }: { id: string; label: string; value: number; min: number; max: number; step: number; unit: string; onInput: (v: number) => void; onCommit: () => void }) {
  return (
    <div className="aprow aset">
      <label className="aset__label" htmlFor={id}>
        <b>{label}</b>
      </label>
      <div className="range">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={`${value} ${unit === "px" ? "pixels" : "percent"}`}
          style={{ "--v": (value - min) / (max - min) } as React.CSSProperties}
          onChange={(e) => onInput(Number(e.target.value))}
          onPointerUp={onCommit}
          onKeyUp={onCommit}
          onBlur={onCommit}
        />
        <output htmlFor={id}>
          {value}
          {unit}
        </output>
      </div>
    </div>
  );
}

type Opt = { id: string; label: string; icon?: IconName };
function Radios({ value, options, onChange, label }: { value: string; options: Opt[]; onChange: (id: string, el: HTMLElement) => void; label: string }) {
  return (
    <div
      className="radios"
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => {
        const i = options.findIndex((o) => o.id === value);
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const el = e.currentTarget;
        onChange(options[(i + d + options.length) % options.length].id, el);
        requestAnimationFrame(() => el.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
      }}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          tabIndex={o.id === value ? 0 : -1}
          onClick={(e) => {
            bump(e.currentTarget);
            onChange(o.id, e.currentTarget);
          }}
        >
          {o.icon && <Icon name={o.icon} size="sm" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ColorRow({ id, label, value, hint, onPick, onLive }: { id: string; label: string; value: string; hint?: string; onPick: (v: string) => void; onLive: (v: string) => void }) {
  const [text, setText] = useState(value);
  const [err, setErr] = useState("");
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (text.toLowerCase() !== value) {
      setText(value);
      setErr("");
    }
  }
  return (
    <div className="aprow aset">
      <label className="aset__label" htmlFor={id}>
        <b>{label}</b>
      </label>
      <div className="aprow aset__ctl">
        <div className="colorrow">
          <input
            id={id}
            className={`input${err ? " is-bad" : ""}`}
            value={text}
            maxLength={7}
            spellCheck={false}
            aria-invalid={!!err}
            aria-describedby={err ? `${id}-e` : hint ? `${id}-w` : undefined}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const v = e.target.value.trim();
              setText(v);
              if (HEX.test(v)) {
                setErr("");
                onPick(v.toLowerCase());
              } else setErr("Gunakan kode warna hex seperti #ff7a3d.");
            }}
          />
          <span className="colorrow__sw" style={{ background: value }}>
            <input
              type="color"
              value={value}
              aria-label={`Pilih warna ${label.toLowerCase()}`}
              onInput={(e) => {
                const v = (e.target as HTMLInputElement).value;
                setText(v);
                setErr("");
                onLive(v);
              }}
              onChange={(e) => onPick(e.target.value)}
            />
          </span>
        </div>
        {err ? (
          <small className="bad" id={`${id}-e`} role="alert">
            {err}
          </small>
        ) : hint ? (
          <small className="warn" id={`${id}-w`}>
            <Icon name="alert" size="sm" />
            {hint}
          </small>
        ) : null}
      </div>
    </div>
  );
}

function AppearanceTab() {
  useData();
  const [, tick] = useState(0);
  const a = getAppearance();
  const mode = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  /** Apply for good (saved, theme flips animate from `from`). */
  const pick = (patch: Partial<Appearance>, from?: Element | null) => {
    const n = { ...getAppearance(), ...patch } as Appearance;
    n.preset = presetOf(n);
    setAppearance(n, from);
    tick((x) => x + 1);
  };
  /** Apply while dragging: paint now, keep it in memory. */
  const live = (patch: Partial<Appearance>) => {
    const n = { ...getAppearance(), ...patch } as Appearance;
    n.preset = presetOf(n);
    applyVars(n, mode);
    saveAppearance(n, true);
    tick((x) => x + 1);
  };
  const low = lowContrast(a.primary, a.tint, mode, a.secondary);
  const ground = backgroundOf(a.tint);
  return (
    <div className="appear">
      <section className="card apcard appear__controls" aria-label="Tampilan">
        <div className="aprow aset">
          <span className="aset__label">
            <b>Tema</b>
          </span>
          <Radios
            value={a.theme}
            label="Tema"
            onChange={(v, el) => pick({ theme: v as Appearance["theme"] }, el)}
            options={[
              { id: "light", label: "Terang", icon: "sun" },
              { id: "dark", label: "Gelap", icon: "moon" },
              { id: "system", label: "Sistem", icon: "monitor" },
            ]}
          />
        </div>
        <div className="aprow aset aset--wide">
          <span className="aset__label">
            <b>Palet</b>
          </span>
          <div className="presets">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                className="preset"
                aria-pressed={a.preset === p.id}
                onClick={(e) => {
                  bump(e.currentTarget);
                  pick({ primary: p.primary, secondary: p.secondary });
                }}
              >
                <span className="preset__dots">
                  <i style={{ background: p.primary }}>
                    <span className="sr">primary {p.primary}</span>
                  </i>
                  <i style={{ background: p.secondary }}>
                    <span className="sr">secondary {p.secondary}</span>
                  </i>
                </span>
                {p.name}
              </button>
            ))}
          </div>
        </div>
        <ColorRow id="ap-p" label="Utama" value={a.primary} hint={low ? `Kontras rendah di mode ${mode === "dark" ? "gelap" : "terang"} — tombol mungkin sulit terlihat.` : undefined} onPick={(v) => pick({ primary: v })} onLive={(v) => live({ primary: v })} />
        <ColorRow id="ap-s" label="Sekunder & bingkai" value={a.secondary} onPick={(v) => pick({ secondary: v })} onLive={(v) => live({ secondary: v })} />
        <div className="aprow aset aset--wide">
          <span className="aset__label">
            <b>Latar</b>
          </span>
          <div
            className="grounds"
            role="radiogroup"
            aria-label="Latar"
            onKeyDown={(e) => {
              const i = Math.max(
                0,
                BACKGROUNDS.findIndex((b) => b.id === ground),
              );
              const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              const el = e.currentTarget;
              pick({ tint: normTint(BACKGROUNDS[(i + d + BACKGROUNDS.length) % BACKGROUNDS.length].tint) });
              requestAnimationFrame(() => el.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
            }}
          >
            {BACKGROUNDS.map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                className="ground"
                aria-checked={ground === b.id}
                tabIndex={ground === b.id || (ground === "custom" && b.id === "paper") ? 0 : -1}
                onClick={(e) => {
                  bump(e.currentTarget);
                  pick({ tint: normTint(b.tint) });
                }}
              >
                <i style={{ background: cssVars({ ...a, tint: b.tint }, mode)["--bg"] }} />
                {b.name}
              </button>
            ))}
          </div>
        </div>
        <ColorRow id="ap-t" label="Latar kustom" value={a.tint} onPick={(v) => pick({ tint: normTint(v) })} onLive={(v) => live({ tint: normTint(v) })} />
        <div className="aprow aset">
          <span className="aset__label">
            <b>Ukuran teks</b>
          </span>
          <Radios value={a.text} label="Ukuran teks" onChange={(v) => pick({ text: v as Appearance["text"] })} options={["S", "M", "L", "XL"].map((x) => ({ id: x, label: x }))} />
        </div>
        <Slider id="ap-g" label="Cahaya" value={a.glow} min={0} max={30} step={5} unit="%" onInput={(v) => live({ glow: v })} onCommit={() => pick({})} />
        <div className="aprow aset">
          <span className="aset__label">
            <b>Font judul</b>
          </span>
          <Radios
            value={a.head}
            label="Font judul"
            onChange={(v) => pick({ head: v as Appearance["head"] })}
            options={[
              { id: "urbanist", label: "Urbanist" },
              { id: "oswald", label: "Oswald" },
            ]}
          />
        </div>
        <div className="aprow aset">
          <span className="aset__label">
            <b>Gaya</b>
          </span>
          <Radios
            value={a.surface}
            label="Gaya"
            onChange={(v) => pick({ surface: v as Appearance["surface"] })}
            options={[
              { id: "solid", label: "Solid" },
              { id: "glass", label: "Kaca" },
            ]}
          />
        </div>
        <Slider id="ap-r" label="Kelengkungan" value={a.radius} min={0} max={20} step={2} unit="px" onInput={(v) => live({ radius: v })} onCommit={() => pick({})} />
        <div className="aprow aset">
          <span className="aset__label">
            <b>Kepadatan</b>
          </span>
          <Radios
            value={a.density}
            label="Kepadatan"
            onChange={(v) => pick({ density: v as Appearance["density"] })}
            options={[
              { id: "comfortable", label: "Lega" },
              { id: "compact", label: "Ringkas" },
            ]}
          />
        </div>
        <Slider id="ap-f" label="Cincin fokus" value={a.ring} min={2} max={4} step={1} unit="px" onInput={(v) => live({ ring: v })} onCommit={() => pick({})} />
        <div className="aprow aset">
          <span className="aset__label">
            <b>Animasi</b>
          </span>
          <Radios
            value={a.motion}
            label="Animasi"
            onChange={(v) => pick({ motion: v as Appearance["motion"] })}
            options={[
              { id: "full", label: "Penuh" },
              { id: "calm", label: "Tenang" },
            ]}
          />
        </div>
        <div className="appear__hint aphint">
          <span>
            <Icon name="sparkle" size="sm" />
            Ubah pengaturan dan seluruh aplikasi mengikutinya.
          </span>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={async (e) => {
              const el = e.currentTarget;
              if (await confirmDialog({ title: "Atur ulang tampilan?", body: "Warna, latar, ukuran teks, gaya, dan animasi kembali ke bawaan NTADASH.", ok: "Atur ulang" })) {
                resetAppearance();
                setAppearance({ ...DEFAULTS }, el);
                tick((x) => x + 1);
                toast("Tampilan dikembalikan ke bawaan");
              }
            }}
          >
            <Icon name="refresh" />
            Atur ulang
          </button>
        </div>
      </section>
      <aside className="card appear__preview" aria-label="Pratinjau">
        <span className="eyebrow">Pratinjau</span>
        <h3 className="pv__title">
          <Logo className="pv__logo" />
          Selamat sore, Rizky
        </h3>
        <div className="pv__tiles">
          <span className="kpi pv__tile">
            <span className="kpi__label">Jam tercatat</span>
            <b className="kpi__value">3,078h</b>
          </span>
          <span className="slab pv__tile pv__slab">
            <span className="kpi__label">Sedang berjalan</span>
            <b className="kpi__value">1:24:09</b>
          </span>
        </div>
        <div className="pv__row">
          <Pill tone="good" dot={false}>
            Bekerja
          </Pill>
          <Pill tone="warn" dot={false}>
            Menunggu
          </Pill>
          <span className="prio prio--High">Tinggi</span>
          <span className="chip" aria-pressed="true">
            Terpilih
          </span>
        </div>
        <input className="input" placeholder="Cari…" tabIndex={-1} aria-hidden="true" />
        <div className="pv__chart" aria-hidden="true">
          <MiniBars values={[6, 7, 5, 8, 7, 9, 8]} label="" />
        </div>
        <div className="pv__row">
          <button type="button" className="btn btn--primary btn--sm" tabIndex={-1}>
            Utama
          </button>
          <button type="button" className="btn btn--sm" tabIndex={-1}>
            Sekunder
          </button>
        </div>
      </aside>
    </div>
  );
}

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
function DataTab() {
  useData();
  const row = (title: string, sub: string, run: () => void) => (
    <div className="row-set">
      <span className="row-set__text">
        <b>{title}</b>
        <small>{sub}</small>
      </span>
      <button type="button" className="btn" onClick={run}>
        <Icon name="download" />
        Ekspor
      </button>
    </div>
  );
  return (
    <section className="card setcard">
      {row("Catatan waktu", "Semua catatan beserta karyawan, proyek, tugas, menit, dan status, dalam CSV", exportEntries)}
      {row("Karyawan", "Nama, jabatan, tim, shift, dan tanggal bergabung", () =>
        downloadCsv("ntadash-karyawan.csv", [["Nama", "Jabatan", "Tim", "Email", "Lokasi kerja", "Shift", "Bergabung"], ...S.people.map((p) => [p.name, p.role, p.team, p.email, p.place, p.shift, iso(p.start)])]),
      )}
      {row("Cuti", "Semua pengajuan, jenis, tanggal, dan keputusannya", () =>
        downloadCsv("ntadash-cuti.csv", [["Karyawan", "Jenis", "Dari", "Sampai", "Status"], ...S.leave.map((l) => [person(l.person)?.name ?? "", l.kind, iso(l.from), iso(l.to), l.status])]),
      )}
      {row("Tugas", "Tugas terbuka dan selesai beserta proyek dan penanggung jawab", () =>
        downloadCsv("ntadash-tugas.csv", [["Tugas", "Proyek", "Penanggung jawab", "Tenggat", "Prioritas", "Status"], ...S.tasks.map((t) => [t.title, project(t.project)?.name ?? "", person(t.assignee)?.name ?? "", iso(t.due), t.priority, t.status])]),
      )}
      <div className="row-set">
        <span className="row-set__text">
          <b>Atur ulang data demo</b>
          <small>Kembalikan jam, timer, tugas, cuti, dan pemesanan ke kondisi awal</small>
        </span>
        <button
          type="button"
          className="btn btn--danger"
          onClick={async () => {
            if (await confirmDialog({ title: "Atur ulang demo?", body: "Semua catatan, timer, tugas, dan pengajuan yang Anda ubah akan kembali ke awal.", ok: "Atur ulang", danger: true })) {
              resetData();
              toast("Data demo diatur ulang");
            }
          }}
        >
          <Icon name="refresh" />
          Atur ulang
        </button>
      </div>
    </section>
  );
}

export default function SettingsView({ sub }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  return (
    <div className="page" ref={ref}>
      <PageHead title="Pengaturan" sub="Profil Anda, aturan kerja perusahaan, notifikasi, dan tampilan NTADASH." />
      <SubTabs page="settings" sub={sub} />
      <TabView
        page="settings"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".card"));
          fadeIn(qsa(root, ".row-set, .aset"), { delay: 0.2, stagger: 0.02 });
        }}
      >
        {sub === "workspace" ? <Workspace /> : sub === "notifications" ? <Notifications /> : sub === "appearance" ? <AppearanceTab /> : sub === "data" ? <DataTab /> : <Profile />}
      </TabView>
    </div>
  );
}

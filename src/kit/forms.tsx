"use client";

/* Global "Tambah baru" forms (log time, timer, task, leave, employee, project, room) and CSV export. */

import { useState } from "react";
import { addPerson, addProject, addTask, bookRoom, leaveDays, logEntry, person, project, requestLeave, S, SHIFTS, startTimer, TEAMS } from "./data";
import { fmtDate, fmtMins, fromIsoDay, isoDay, parseDur, toCsv } from "./format";
import { Icon, type IconName } from "./icon";
import { openModal, toast } from "./layers";
import { shake } from "./motion";
import { navigate } from "./router";
import { DAY, DEMO_NOW, TODAY, now } from "./time";
import { Field, invalid, type Errors } from "./ui";
import type { Hue, Priority, ShiftId, LeaveKind } from "./types";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Focus the first invalid field and shake the form. Returns true when there are errors. */
export function failed(form: HTMLElement, errs: Errors) {
  const id = Object.keys(errs).find((k) => errs[k]);
  if (!id) return false;
  document.getElementById(id)?.focus();
  shake(form);
  return true;
}
export function downloadCsv(name: string, rows: unknown[][]) {
  const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
  toast(`${name} diekspor`);
}
export const exportEntries = () =>
  downloadCsv("ntadash-catatan-waktu.csv", [
    ["Tanggal", "Mulai", "Karyawan", "Proyek", "Tugas", "Menit", "Ditagihkan", "Status"],
    ...S.entries
      .slice()
      .sort((a, b) => a.start - b.start)
      .map((e) => [new Date(e.start).toISOString().slice(0, 10), new Date(e.start).toTimeString().slice(0, 5), person(e.person)?.name ?? "", project(e.project)?.name ?? "", e.task, e.mins, e.billable ? "ya" : "tidak", e.status]),
  ]);

const activeProjects = () => S.projects.filter((p) => p.status === "active");
const ProjectOptions = () => (
  <>
    {activeProjects().map((p) => (
      <option key={p.id} value={p.id}>
        {p.name}
      </option>
    ))}
  </>
);
export const PeopleOptions = () => (
  <>
    {S.people.map((p) => (
      <option key={p.id} value={p.id}>
        {p.name}
      </option>
    ))}
  </>
);
const Foot = ({ close, icon, label, sum }: { close?: () => void; icon?: IconName; label: string; sum?: React.ReactNode }) => (
  <div className="formfoot span2">
    {sum}
    {close && (
      <button type="button" className="btn" onClick={close}>
        Batal
      </button>
    )}
    <button type="submit" className="btn btn--primary">
      {icon && <Icon name={icon} />}
      {label}
    </button>
  </div>
);

/* ---------- Log time ---------- */
export type LogPreset = { person?: string; project?: string; day?: number };
export function LogTimeForm({ close, preset }: { close?: () => void; preset?: LogPreset }) {
  const first = preset?.project ?? activeProjects()[0].id;
  const [f, set] = useState({ person: preset?.person ?? S.me, project: first, task: "", day: isoDay(preset?.day ?? TODAY), start: "09:00", dur: "", billable: project(first)?.billable ?? true, note: "" });
  const [errs, setErrs] = useState<Errors>({});
  const mins = parseDur(f.dur);
  const pr = project(f.project);
  return (
    <form
      className="formgrid"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const [h, m] = f.start.split(":").map(Number);
        const t = fromIsoDay(f.day, h ?? 9, m ?? 0);
        const er: Errors = {
          "lt-t": f.task.trim().length >= 2 ? undefined : "Apa yang Anda kerjakan?",
          "lt-d": isNaN(t) ? "Pilih tanggal." : t > now() ? "Waktu itu belum terjadi." : t < TODAY - 13 * DAY ? "Lebih dari dua minggu: minta ke manajer." : undefined,
          "lt-u": mins > 0 ? (mins > 720 ? "Satu catatan maksimal 12 jam." : undefined) : "Coba 1:30, 1j 30m atau 90m.",
        };
        setErrs(er);
        if (failed(e.currentTarget, er)) return;
        if (!logEntry({ person: f.person, project: f.project, task: f.task, start: t, mins, billable: f.billable, note: f.note.trim() || undefined })) {
          setErrs({ "lt-u": "Catatan itu tidak dapat disimpan." });
          return;
        }
        close?.();
        set((x) => ({ ...x, task: "", dur: "", note: "" }));
        toast(`${fmtMins(mins)} dicatat di ${project(f.project)!.name}`);
      }}
    >
      <Field id="lt-p" label="Siapa">
        <select className="select" id="lt-p" value={f.person} onChange={(e) => set({ ...f, person: e.target.value })}>
          <PeopleOptions />
        </select>
      </Field>
      <Field id="lt-pr" label="Proyek">
        <select className="select" id="lt-pr" value={f.project} onChange={(e) => set({ ...f, project: e.target.value, billable: project(e.target.value)?.billable ?? true })}>
          <ProjectOptions />
        </select>
      </Field>
      <Field id="lt-t" label="Tugas" error={errs["lt-t"]} span>
        <input className="input" {...invalid(errs, "lt-t")} list="lt-tasks" value={f.task} onChange={(e) => set({ ...f, task: e.target.value })} placeholder="Halaman utama" />
      </Field>
      <datalist id="lt-tasks">
        {pr?.tasks.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <Field id="lt-d" label="Tanggal" error={errs["lt-d"]}>
        <input className="input" type="date" {...invalid(errs, "lt-d")} value={f.day} max={isoDay(DEMO_NOW)} onChange={(e) => set({ ...f, day: e.target.value })} />
      </Field>
      <Field id="lt-s" label="Mulai">
        <input className="input" id="lt-s" type="time" value={f.start} onChange={(e) => set({ ...f, start: e.target.value })} />
      </Field>
      <Field id="lt-u" label="Durasi" error={errs["lt-u"]} hint="1:30, 1j 30m atau 90m">
        <input className="input" {...invalid(errs, "lt-u")} inputMode="decimal" value={f.dur} onChange={(e) => set({ ...f, dur: e.target.value })} placeholder="1j 30m" />
      </Field>
      <div className="field">
        <span>Ditagihkan</span>
        <label className="checkline">
          <input type="checkbox" checked={f.billable} onChange={(e) => set({ ...f, billable: e.target.checked })} /> Tagihkan ke {pr ? S.clients.find((c) => c.id === pr.client)?.name : "klien"}
        </label>
      </div>
      <Foot
        close={close}
        icon="plus"
        label="Catat waktu"
        sum={
          mins > 0 && (
            <span className="formfoot__sum">
              Entry<b>{fmtMins(mins)}</b>
            </span>
          )
        }
      />
    </form>
  );
}
export const openLogTime = (preset?: LogPreset) => openModal({ title: "Catat waktu", sub: "Masuk ke timesheet minggu ini sebagai draf sampai diajukan.", body: (c) => <LogTimeForm close={c} preset={preset} /> });

/* ---------- Timer ---------- */
function TimerForm({ close }: { close: () => void }) {
  const [f, set] = useState({ project: activeProjects()[0].id, task: "" });
  const [errs, setErrs] = useState<Errors>({});
  return (
    <form
      className="formgrid"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const er = { "tm-t": f.task.trim().length >= 2 ? undefined : "Tulis apa yang Anda mulai." };
        setErrs(er);
        if (failed(e.currentTarget, er)) return;
        startTimer(S.me, f.project, f.task);
        close();
        toast(`Timer dimulai · ${f.task.trim()}`);
        navigate("time/timer");
      }}
    >
      <Field id="tm-p" label="Proyek" span>
        <select className="select" id="tm-p" value={f.project} onChange={(e) => set({ ...f, project: e.target.value })}>
          <ProjectOptions />
        </select>
      </Field>
      <Field id="tm-t" label="Tugas" error={errs["tm-t"]} span>
        <input className="input" {...invalid(errs, "tm-t")} list="tm-tasks" value={f.task} onChange={(e) => set({ ...f, task: e.target.value })} placeholder="Apa yang sedang Anda kerjakan?" />
      </Field>
      <datalist id="tm-tasks">
        {project(f.project)?.tasks.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <Foot close={close} icon="play" label="Mulai timer" />
    </form>
  );
}
export const openStartTimer = () => openModal({ title: "Mulai timer", sub: "Timer yang berjalan berhenti otomatis saat Anda memulai timer lain.", body: (c) => <TimerForm close={c} /> });

/* ---------- Task ---------- */
export type TaskPreset = { project?: string; status?: "todo" | "doing" | "review" | "done" };
function TaskForm({ close, preset }: { close: () => void; preset?: TaskPreset }) {
  const [f, set] = useState({ title: "", project: preset?.project ?? activeProjects()[0].id, assignee: S.me, due: isoDay(DEMO_NOW + 3 * DAY), priority: "Medium" as Priority, est: "4" });
  const [errs, setErrs] = useState<Errors>({});
  return (
    <form
      className="formgrid"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const est = Number(f.est);
        const er = {
          "tk-t": f.title.trim().length >= 3 ? undefined : "Apa yang perlu dikerjakan?",
          "tk-d": isNaN(fromIsoDay(f.due)) ? "Pilih tanggal." : undefined,
          "tk-e": est > 0 && est <= 80 ? undefined : "Antara 0,5 dan 80 jam.",
        };
        setErrs(er);
        if (failed(e.currentTarget, er)) return;
        addTask({ title: f.title, project: f.project, assignee: f.assignee, due: fromIsoDay(f.due, 17), priority: f.priority, est, status: preset?.status });
        close();
        toast(`Tugas ditambahkan untuk ${person(f.assignee)!.name.split(" ")[0]}`);
      }}
    >
      <Field id="tk-t" label="Tugas" error={errs["tk-t"]} span>
        <input className="input" {...invalid(errs, "tk-t")} value={f.title} onChange={(e) => set({ ...f, title: e.target.value })} placeholder="Desain halaman harga" />
      </Field>
      <Field id="tk-p" label="Proyek">
        <select className="select" id="tk-p" value={f.project} onChange={(e) => set({ ...f, project: e.target.value })}>
          <ProjectOptions />
        </select>
      </Field>
      <Field id="tk-a" label="Penanggung jawab">
        <select className="select" id="tk-a" value={f.assignee} onChange={(e) => set({ ...f, assignee: e.target.value })}>
          <PeopleOptions />
        </select>
      </Field>
      <Field id="tk-d" label="Tenggat" error={errs["tk-d"]}>
        <input className="input" type="date" {...invalid(errs, "tk-d")} value={f.due} onChange={(e) => set({ ...f, due: e.target.value })} />
      </Field>
      <Field id="tk-r" label="Prioritas">
        <select className="select" id="tk-r" value={f.priority} onChange={(e) => set({ ...f, priority: e.target.value as Priority })}>
          {["High", "Medium", "Low"].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <Field id="tk-e" label="Estimasi (jam)" error={errs["tk-e"]}>
        <input className="input" inputMode="decimal" {...invalid(errs, "tk-e")} value={f.est} onChange={(e) => set({ ...f, est: e.target.value })} />
      </Field>
      <Foot close={close} icon="plus" label="Tambah tugas" />
    </form>
  );
}
export const openNewTask = (preset?: TaskPreset) => openModal({ title: "Tugas baru", sub: "Tugas masuk ke papan dan daftar penanggung jawab.", body: (c) => <TaskForm close={c} preset={preset} /> });

/* ---------- Leave ---------- */
function LeaveForm({ close }: { close: () => void }) {
  const [f, set] = useState({ person: S.me, kind: "Tahunan" as LeaveKind, from: isoDay(DEMO_NOW + 7 * DAY), to: isoDay(DEMO_NOW + 9 * DAY), note: "" });
  const [errs, setErrs] = useState<Errors>({});
  const from = fromIsoDay(f.from, 0);
  const to = fromIsoDay(f.to, 0);
  const days = !isNaN(from) && !isNaN(to) && to >= from ? leaveDays({ from, to }) : 0;
  return (
    <form
      className="formgrid"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const er = {
          "lv-f": isNaN(from) || from < TODAY ? "Mulai hari ini atau setelahnya." : undefined,
          "lv-t": isNaN(to) || to < from ? "Berakhir pada atau setelah hari pertama." : days === 0 ? "Hari-hari itu akhir pekan atau hari libur." : undefined,
        };
        setErrs(er);
        if (failed(e.currentTarget, er)) return;
        requestLeave({ person: f.person, kind: f.kind, from, to, note: f.note.trim() || undefined });
        close();
        toast(`Cuti ${f.kind.toLowerCase()} ${days} hari diajukan`);
        navigate("leave/requests");
      }}
    >
      <Field id="lv-p" label="Siapa">
        <select className="select" id="lv-p" value={f.person} onChange={(e) => set({ ...f, person: e.target.value })}>
          <PeopleOptions />
        </select>
      </Field>
      <Field id="lv-k" label="Jenis">
        <select className="select" id="lv-k" value={f.kind} onChange={(e) => set({ ...f, kind: e.target.value as LeaveKind })}>
          {["Tahunan", "Sakit", "Pribadi", "Melahirkan", "Tanpa gaji"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </Field>
      <Field id="lv-f" label="Hari pertama" error={errs["lv-f"]}>
        <input className="input" type="date" {...invalid(errs, "lv-f")} value={f.from} onChange={(e) => set({ ...f, from: e.target.value })} />
      </Field>
      <Field id="lv-t" label="Hari terakhir" error={errs["lv-t"]}>
        <input className="input" type="date" {...invalid(errs, "lv-t")} value={f.to} onChange={(e) => set({ ...f, to: e.target.value })} />
      </Field>
      <Field id="lv-n" label="Catatan (opsional)" span>
        <input className="input" id="lv-n" value={f.note} onChange={(e) => set({ ...f, note: e.target.value })} />
      </Field>
      <Foot
        close={close}
        label="Ajukan cuti"
        sum={
          days > 0 && (
            <span className="formfoot__sum">
              Working days<b>{days}</b>
            </span>
          )
        }
      />
    </form>
  );
}
export const openRequestLeave = () => openModal({ title: "Ajukan cuti", sub: "Akhir pekan dan hari libur nasional tidak dihitung.", body: (c) => <LeaveForm close={c} /> });

/* ---------- Employee ---------- */
function PersonForm({ close }: { close: () => void }) {
  const [f, set] = useState({ name: "", role: "", team: "Teknologi", email: "", place: "Kantor", start: isoDay(DEMO_NOW + 14 * DAY), shift: "core" as ShiftId });
  const [errs, setErrs] = useState<Errors>({});
  return (
    <form
      className="formgrid"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const er = {
          "pp-n": f.name.trim().split(/\s+/).length >= 2 ? undefined : "Nama depan dan belakang.",
          "pp-r": f.role.trim().length >= 2 ? undefined : "Apa perannya?",
          "pp-e": EMAIL.test(f.email.trim()) ? (S.people.some((p) => p.email === f.email.trim().toLowerCase()) ? "Email ini sudah dipakai." : undefined) : "Format alamat email tidak valid.",
          "pp-d": isNaN(fromIsoDay(f.start)) ? "Pilih tanggal mulai." : undefined,
        };
        setErrs(er);
        if (failed(e.currentTarget, er)) return;
        const id = addPerson({ name: f.name.trim(), role: f.role.trim(), team: f.team, email: f.email.trim().toLowerCase(), place: f.place, start: fromIsoDay(f.start), shift: f.shift });
        close();
        toast(`${f.name.trim()} ditambahkan ke ${f.team}`);
        navigate(`employees/directory/${id}`);
      }}
    >
      <Field id="pp-n" label="Nama lengkap" error={errs["pp-n"]}>
        <input className="input" {...invalid(errs, "pp-n")} value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} />
      </Field>
      <Field id="pp-r" label="Jabatan" error={errs["pp-r"]}>
        <input className="input" {...invalid(errs, "pp-r")} value={f.role} onChange={(e) => set({ ...f, role: e.target.value })} placeholder="Frontend developer" />
      </Field>
      <Field id="pp-e" label="Email kantor" error={errs["pp-e"]}>
        <input className="input" type="email" {...invalid(errs, "pp-e")} value={f.email} onChange={(e) => set({ ...f, email: e.target.value })} placeholder="nama@ntadash.co.id" />
      </Field>
      <Field id="pp-t" label="Tim">
        <select className="select" id="pp-t" value={f.team} onChange={(e) => set({ ...f, team: e.target.value })}>
          {TEAMS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Field id="pp-w" label="Lokasi kerja">
        <select className="select" id="pp-w" value={f.place} onChange={(e) => set({ ...f, place: e.target.value })}>
          <option>Kantor</option>
          <option>Remote</option>
        </select>
      </Field>
      <Field id="pp-s" label="Shift">
        <select className="select" id="pp-s" value={f.shift} onChange={(e) => set({ ...f, shift: e.target.value as ShiftId })}>
          {SHIFTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="pp-d" label="Tanggal mulai" error={errs["pp-d"]} span>
        <input className="input" type="date" {...invalid(errs, "pp-d")} value={f.start} onChange={(e) => set({ ...f, start: e.target.value })} />
      </Field>
      <Foot close={close} icon="userPlus" label="Tambah karyawan" />
    </form>
  );
}
export const openAddPerson = () => openModal({ title: "Tambah karyawan", sub: "Laptop dan meja disiapkan untuk hari pertamanya.", body: (c) => <PersonForm close={c} /> });

/* ---------- Project ---------- */
const HUES: Hue[] = ["sky", "sand", "teal", "moss", "peach", "clay", "slate"];
function ProjectForm({ close }: { close: () => void }) {
  const [f, set] = useState({ name: "", client: S.clients[0].id, budget: "400", due: isoDay(DEMO_NOW + 60 * DAY), lead: S.me, hue: "teal" as Hue, billable: true });
  const [errs, setErrs] = useState<Errors>({});
  return (
    <form
      className="formgrid"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const budget = Number(f.budget.replace(/[,\s]/g, ""));
        const er = {
          "pj-n": f.name.trim().length >= 3 ? undefined : "Beri nama proyek.",
          "pj-b": budget >= 10 && budget <= 2e4 ? undefined : "Antara 10 dan 20.000 jam.",
          "pj-d": isNaN(fromIsoDay(f.due)) || fromIsoDay(f.due) < DEMO_NOW ? "Pilih tanggal setelah hari ini." : undefined,
        };
        setErrs(er);
        if (failed(e.currentTarget, er)) return;
        const id = addProject({ name: f.name, client: f.client, budget, due: fromIsoDay(f.due, 17), lead: f.lead, hue: f.hue, billable: f.billable });
        close();
        toast(`${f.name.trim()} created`);
        if (id) navigate(`projects/all/${id}`);
      }}
    >
      <Field id="pj-n" label="Nama proyek" error={errs["pj-n"]} span>
        <input className="input" {...invalid(errs, "pj-n")} value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} placeholder="Onboarding LancangPay v2" />
      </Field>
      <Field id="pj-c" label="Klien">
        <select className="select" id="pj-c" value={f.client} onChange={(e) => set({ ...f, client: e.target.value, billable: e.target.value !== "c-fernhill" })}>
          {S.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="pj-l" label="Penanggung jawab">
        <select className="select" id="pj-l" value={f.lead} onChange={(e) => set({ ...f, lead: e.target.value })}>
          <PeopleOptions />
        </select>
      </Field>
      <Field id="pj-b" label="Anggaran (jam)" error={errs["pj-b"]}>
        <input className="input" inputMode="numeric" {...invalid(errs, "pj-b")} value={f.budget} onChange={(e) => set({ ...f, budget: e.target.value })} />
      </Field>
      <Field id="pj-d" label="Tenggat" error={errs["pj-d"]}>
        <input className="input" type="date" {...invalid(errs, "pj-d")} value={f.due} onChange={(e) => set({ ...f, due: e.target.value })} />
      </Field>
      <div className="field span2">
        <span>Warna</span>
        <div className="radios" role="radiogroup" aria-label="Warna">
          {HUES.map((h) => (
            <button key={h} type="button" role="radio" aria-checked={f.hue === h} onClick={() => set({ ...f, hue: h })}>
              <i className={`pmark pmark--${h}`} />
              {h[0].toUpperCase() + h.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <Foot close={close} icon="folder" label="Buat proyek" />
    </form>
  );
}
export const openNewProject = () => openModal({ title: "Proyek baru", body: (c) => <ProjectForm close={c} /> });

/* ---------- Room ---------- */
export type RoomPreset = { room?: string; start?: string };
export function RoomForm({ close, preset }: { close?: () => void; preset?: RoomPreset }) {
  const [f, set] = useState({ room: preset?.room ?? S.rooms[0].id, day: isoDay(DEMO_NOW), start: preset?.start ?? "16:00", mins: "30", title: "" });
  const [errs, setErrs] = useState<Errors>({});
  return (
    <form
      className="formgrid"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const [h, m] = f.start.split(":").map(Number);
        const t = fromIsoDay(f.day, h ?? 9, m ?? 0);
        const er = {
          "rm-t": f.title.trim().length >= 2 ? undefined : "Rapat tentang apa?",
          "rm-s": isNaN(t) ? "Pilih waktu." : t < now() - 5 * 6e4 ? "Pilih waktu setelah sekarang." : undefined,
        };
        setErrs(er);
        if (failed(e.currentTarget, er)) return;
        if (!bookRoom({ room: f.room, start: t, mins: Number(f.mins), title: f.title })) {
          setErrs({ "rm-s": "Ruangan sudah dipakai di jam itu. Coba waktu lain." });
          failed(e.currentTarget, { "rm-s": "x" });
          return;
        }
        close?.();
        toast(`${S.rooms.find((r) => r.id === f.room)!.name} dipesan · ${fmtDate(t)} ${f.start}`);
        navigate("office/rooms");
      }}
    >
      <Field id="rm-t" label="Rapat" error={errs["rm-t"]} span>
        <input className="input" {...invalid(errs, "rm-t")} value={f.title} onChange={(e) => set({ ...f, title: e.target.value })} placeholder="Review desain" />
      </Field>
      <Field id="rm-r" label="Ruangan">
        <select className="select" id="rm-r" value={f.room} onChange={(e) => set({ ...f, room: e.target.value })}>
          {S.rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.seats} kursi
            </option>
          ))}
        </select>
      </Field>
      <Field id="rm-d" label="Tanggal">
        <input className="input" type="date" id="rm-d" value={f.day} min={isoDay(DEMO_NOW)} onChange={(e) => set({ ...f, day: e.target.value })} />
      </Field>
      <Field id="rm-s" label="Mulai" error={errs["rm-s"]}>
        <input className="input" type="time" step={900} {...invalid(errs, "rm-s")} value={f.start} onChange={(e) => set({ ...f, start: e.target.value })} />
      </Field>
      <Field id="rm-m" label="Durasi">
        <select className="select" id="rm-m" value={f.mins} onChange={(e) => set({ ...f, mins: e.target.value })}>
          {[15, 30, 45, 60, 90, 120].map((m) => (
            <option key={m} value={m}>
              {fmtMins(m)}
            </option>
          ))}
        </select>
      </Field>
      <Foot close={close} icon="calendar" label="Pesan ruangan" />
    </form>
  );
}
export const openBookRoom = (preset?: RoomPreset) => openModal({ title: "Pesan ruangan", body: (c) => <RoomForm close={c} preset={preset} /> });

export const ADD_NEW: [IconName, string, () => void][] = [
  ["clock", "Catat waktu", () => openLogTime()],
  ["play", "Mulai timer", () => openStartTimer()],
  ["clipCheck", "Tugas baru", () => openNewTask()],
  ["umbrella", "Ajukan cuti", () => openRequestLeave()],
  ["userPlus", "Tambah karyawan", () => openAddPerson()],
  ["folder", "Proyek baru", () => openNewProject()],
  ["calendar", "Pesan ruangan", () => openBookRoom()],
  ["download", "Ekspor catatan waktu (CSV)", () => exportEntries()],
];

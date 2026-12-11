"use client";

import { useSyncExternalStore } from "react";
import { ALLOC, CLIENT_SEED, HOLIDAY_SEED, PEOPLE_SEED, PROJECT_SEED } from "./seed";
import { DAY, DEMO_NOW, THIS_WEEK, TODAY, at, dayIndex, dayT, isWeekend, now, round1, round2, seeded, startOfDay, sum, weekStart } from "./time";
import type { Asset, Booking, Desk, Entry, Leave, Person, Project, Range, RangeId, Shift, State, Task, TaskStatus, Timer } from "./types";

export const TEAMS = ["Desain", "Teknologi", "Produk", "Pemasaran", "Operasional"];
export const STUDIO = {
  name: "PT NTADASH Digital Indonesia",
  short: "NTADASH",
  city: "Jl. Jend. Sudirman No. 88, Pekanbaru, Riau",
  email: "halo@ntadash.co.id",
  phone: "+62 761 345 1180",
  vat: "01.234.567.8-216.000",
  founded: at(-2300),
};
export const LOGIN = { email: "Ananta@ntadash.co.id", password: "ntadash-demo" };
export const SHIFTS: Shift[] = [
  { id: "early", name: "Pagi", start: 480, end: 990 },
  { id: "core", name: "Reguler", start: 540, end: 1050 },
  { id: "late", name: "Siang", start: 630, end: 1140 },
  { id: "flex", name: "Fleksibel", start: 570, end: 1080 },
];

/* ------------------------------------------------------------------ */
/* Seeded generator: 120 days of attendance, hours and time entries.   */
/* ------------------------------------------------------------------ */

function pickProject(personId: string, r: () => number) {
  const alloc = ALLOC[personId];
  let x = r() * sum(alloc.map((a) => a[1]));
  for (const [id, w] of alloc) {
    x -= w;
    if (x <= 0) return id;
  }
  return alloc[0][0];
}

export function generate(): State {
  const r0 = seeded(350);
  const people: Person[] = PEOPLE_SEED.map((p, i) => ({
    ...p,
    capacity: p.capacity ?? 40,
    cost: p.cost ?? Math.round(28 + r0() * 26) * 4000,
    shift: p.shift ?? (i % 5 == 3 ? "flex" : "core"),
    email: `${p.name.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@ntadash.co.id`,
    phone: `+62 812${Math.floor(1e7 + r0() * 89999999)}`,
  }));
  const projects: Project[] = PROJECT_SEED.map((p) => ({
    ...p,
    members: Object.entries(ALLOC)
      .filter(([, a]) => a.some(([id]) => id === p.id))
      .map(([id]) => id),
  }));
  const holidays = HOLIDAY_SEED.map(([name, y, m, d, half], i) => ({ id: `h${i + 1}`, name, t: new Date(y, m, d).getTime(), half }));
  const isHoliday = (t: number) => holidays.some((h) => !h.half && h.t === startOfDay(t));
  const leave: Leave[] = [
    { id: "l1", person: "p-margot", kind: "Tahunan", from: at(0), to: at(1), status: "approved", asked: at(-21), note: "Pernikahan keluarga di Medan" },
    { id: "l2", person: "p-luca", kind: "Sakit", from: at(-1), to: at(0), status: "approved", asked: at(-1, 8, 10), note: "Demam dan flu" },
    { id: "l3", person: "p-seoyeon", kind: "Tahunan", from: at(18), to: at(29), status: "pending", asked: at(-1, 16, 20), note: "Pulang kampung ke Padang saat libur akhir tahun" },
    { id: "l4", person: "p-daniel", kind: "Pribadi", from: at(8), to: at(8), status: "pending", asked: at(0, 9, 5), note: "Pindahan rumah" },
    { id: "l5", person: "p-priya", kind: "Tahunan", from: at(14), to: at(18), status: "pending", asked: at(-2, 11, 40) },
    { id: "l6", person: "p-kofi", kind: "Tahunan", from: at(21), to: at(25), status: "pending", asked: at(-3, 14, 2), note: "Liburan ke Bukittinggi" },
    { id: "l7", person: "p-ines", kind: "Tahunan", from: at(20), to: at(24), status: "approved", asked: at(-30) },
    { id: "l8", person: "p-hanna", kind: "Tahunan", from: at(-18), to: at(-14), status: "approved", asked: at(-50) },
    { id: "l9", person: "p-felix", kind: "Tahunan", from: at(-40), to: at(-33), status: "approved", asked: at(-80) },
    { id: "l10", person: "p-oliver", kind: "Pribadi", from: at(-9), to: at(-9), status: "approved", asked: at(-12) },
    { id: "l11", person: "p-anjali", kind: "Sakit", from: at(-24), to: at(-23), status: "approved", asked: at(-24, 8, 30) },
    { id: "l12", person: "p-camila", kind: "Tahunan", from: at(-63), to: at(-56), status: "approved", asked: at(-100) },
    { id: "l13", person: "p-karim", kind: "Tanpa gaji", from: at(10), to: at(11), status: "declined", asked: at(-6), note: "Bentrok dengan peluncuran Arengka" },
    { id: "l14", person: "p-mei", kind: "Melahirkan", from: at(60), to: at(180), status: "approved", asked: at(-45) },
    { id: "l15", person: "p-theo", kind: "Tahunan", from: at(-88), to: at(-77), status: "approved", asked: at(-120) },
  ];
  const onLeave = (pid: string, t: number) =>
    leave.some((l) => l.person === pid && l.status === "approved" && startOfDay(l.from) <= startOfDay(t) && startOfDay(l.to) >= startOfDay(t));

  const att: Record<string, string> = {};
  const checkIn: Record<string, number[]> = {};
  const hp: Record<string, number[]> = {};
  const ip: Record<string, number[]> = {};
  const ph: Record<string, number[]> = {};
  projects.forEach((p) => (ph[p.id] = Array(120).fill(0)));
  const entries: Entry[] = [];
  const timers: Timer[] = [];
  const presence: State["presence"] = {};
  let seq = 1;
  const nowMin = new Date(DEMO_NOW).getHours() * 60 + new Date(DEMO_NOW).getMinutes();
  const absentToday = new Set(["p-valeria"]);
  const inMeeting = new Set(["p-yuna", "p-ama", "p-samuel"]);
  const onBreak = new Set(["p-elena"]);
  const leftEarly = new Set(["p-hanna", "p-andre"]);

  for (const p of people) {
    const r = seeded(1e3 + p.id.length * 97 + p.name.charCodeAt(1) * 13);
    let marks = "";
    const ins: number[] = [];
    hp[p.id] = Array(120).fill(0);
    ip[p.id] = Array(120).fill(0);
    const shift = SHIFTS.find((s) => s.id === p.shift)!;
    const fte = p.capacity / 40;
    for (let d = 0; d < 120; d++) {
      const t = dayT(d);
      const isToday = d === 119;
      if (t < startOfDay(p.start)) {
        marks += "-";
        ins.push(0);
        continue;
      }
      if (isWeekend(t)) {
        marks += "W";
        ins.push(0);
        if (r() < 0.08) {
          const h = round1(0.6 + r() * 2.2);
          hp[p.id][d] = h;
          const pr = pickProject(p.id, r);
          ph[pr][d] = (ph[pr][d] ?? 0) + h;
        }
        continue;
      }
      if (isHoliday(t)) {
        marks += "H";
        ins.push(0);
        continue;
      }
      if (onLeave(p.id, t)) {
        marks += "V";
        ins.push(0);
        continue;
      }
      if ((isToday && absentToday.has(p.id)) || (!isToday && r() < 0.022)) {
        marks += "A";
        ins.push(0);
        continue;
      }
      const late = isToday ? p.id === "p-felix" || p.id === "p-kofi" : r() < 0.11;
      const inAt = late ? shift.start + 14 + Math.round(r() * 48) : shift.start - 22 + Math.round(r() * 30);
      marks += late ? "L" : p.place === "Remote" ? "R" : "P";
      ins.push(inAt);
      const span = Math.round((shift.end - shift.start) * fte);
      const lunch = inAt + Math.round(span * 0.42);
      const outAt = isToday ? (leftEarly.has(p.id) ? inAt + span + 45 : nowMin) : inAt + span - 25 + Math.round(r() * 40);
      if (d >= 106) {
        // Last two weeks: real entries.
        const blocks: [number, number][] = [[inAt, Math.min(outAt, lunch)]];
        if (outAt > lunch + 45) blocks.push([lunch + 45, outAt]);
        let logged = 0;
        const runs = isToday && !leftEarly.has(p.id) && !onBreak.has(p.id);
        blocks.forEach(([from, to], bi) => {
          let m = from;
          while (to - m > 25) {
            const lastBlock = bi === blocks.length - 1;
            const len = Math.min(to - m, 50 + Math.round(r() * 130));
            const prId = pickProject(p.id, r);
            const pr = projects.find((x) => x.id === prId)!;
            const task = inMeeting.has(p.id) && isToday && lastBlock && to - m - len < 26 ? "Rapat dengan klien" : pr.tasks[Math.floor(r() * pr.tasks.length)];
            const gap = 5 + Math.round(r() * 14);
            const start = t + m * 6e4;
            if (runs && lastBlock && to - m - len < 26) {
              timers.push({ person: p.id, project: prId, task, since: start });
              m = to;
              break;
            }
            const mins = Math.max(15, Math.round((len - gap) / 5) * 5);
            const status =
              d >= dayIndex(THIS_WEEK)
                ? ["p-ines", "p-daniel", "p-mei", "p-seoyeon", "p-priya", "p-luca", "p-anjali", "p-theo"].includes(p.id) && !isToday
                  ? "pending"
                  : "draft"
                : d >= dayIndex(THIS_WEEK) - 7 && (p.id === "p-karim" || p.id === "p-aiko")
                  ? "pending"
                  : "approved";
            entries.push({ id: `e${seq++}`, person: p.id, project: prId, task, start, mins, billable: pr.billable, status });
            logged += mins;
            ph[prId][d] = (ph[prId][d] ?? 0) + mins / 60;
            m += len;
          }
        });
        hp[p.id][d] = round2(logged / 60);
        const present = Math.max(0, outAt - inAt - (outAt > lunch + 45 ? 45 : 0));
        const running = timers.find((x) => x.person === p.id && startOfDay(x.since) === t) ? (DEMO_NOW - timers.find((x) => x.person === p.id)!.since) / 6e4 : 0;
        ip[p.id][d] = round2(Math.max(0, present - logged - running) / 60);
      } else {
        const h = round1((5.1 + r() * 2) * fte);
        hp[p.id][d] = h;
        ip[p.id][d] = round1((0.5 + r() * 1.1) * fte);
        const alloc = ALLOC[p.id];
        const total = sum(alloc.map((a) => a[1]));
        alloc.forEach(([prId, w]) => {
          ph[prId][d] = (ph[prId][d] ?? 0) + (w / total) * h * (0.75 + r() * 0.5);
        });
      }
    }
    att[p.id] = marks;
    checkIn[p.id] = ins;
  }
  // Older history: scale project hours so they add up to people hours.
  for (let d = 0; d < 106; d++) {
    const ppl = sum(people.map((p) => hp[p.id][d]));
    const prj = sum(projects.map((p) => ph[p.id][d]));
    if (prj > 0) projects.forEach((p) => (ph[p.id][d] = round2((ph[p.id][d] / prj) * ppl)));
  }
  projects.forEach((p) => (ph[p.id] = ph[p.id].map(round2)));

  for (const p of people) {
    const last = att[p.id].slice(-1);
    const timer = timers.find((x) => x.person === p.id);
    presence[p.id] =
      last === "V"
        ? { s: "leave", since: TODAY }
        : last === "A" || leftEarly.has(p.id)
          ? { s: "offline", since: leftEarly.has(p.id) ? at(0, 15, 5) : TODAY }
          : onBreak.has(p.id)
            ? { s: "break", since: at(0, 15, 28) }
            : inMeeting.has(p.id)
              ? { s: "meeting", since: timer?.since ?? at(0, 15, 0) }
              : timer
                ? { s: "working", since: timer.since }
                : { s: "offline", since: TODAY };
  }

  const tasks: Task[] = (
    [
      ["Desain halaman utama", "pr-northwind", "p-ines", "High", "doing", 0, 8],
      ["Integrasi API untuk transfer", "pr-halcyon", "p-daniel", "Medium", "doing", 1, 12],
      ["Rencana konten Januari", "pr-marlow", "p-margot", "Medium", "todo", 3, 6],
      ["Uji pengguna putaran 2", "pr-pulse", "p-anjali", "Low", "todo", 4, 10],
      ["Review proyek bersama Catatku", "pr-ledgerly", "p-oliver", "Medium", "review", 5, 2],
      ["Tampilan error di checkout", "pr-orchard", "p-felix", "High", "todo", 2, 5],
      ["Animasi blokir kartu", "pr-halcyon", "p-priya", "Medium", "review", 1, 4],
      ["Drill-down grafik kohort", "pr-pulse", "p-marco", "High", "doing", 6, 9],
      ["Opsi kepadatan tabel data", "pr-ledgerly", "p-seoyeon", "Low", "doing", 9, 6],
      ["Potongan video sosmed (6 × 15 dtk)", "pr-marlow", "p-priya", "Medium", "todo", 11, 8],
      ["Edit foto halaman menu", "pr-northwind", "p-aiko", "Low", "review", 2, 5],
      ["Upgrade cluster staging", "pr-atlas", "p-kofi", "High", "todo", -1, 4],
      ["Penyetelan relevansi pencarian", "pr-orchard", "p-karim", "Medium", "doing", 7, 10],
      ["Rencana rekrutmen Q1", "pr-atlas", "p-hanna", "Medium", "todo", 8, 3],
      ["Invoice Desember", "pr-atlas", "p-theo", "High", "doing", 1, 4],
      ["Audit aksesibilitas (WCAG 2.2)", "pr-halcyon", "p-mei", "High", "todo", 4, 7],
      ["Proposal: Kampar musim liburan sekolah", "pr-marlow", "p-samuel", "Low", "todo", 14, 5],
      ["Naskah layar onboarding", "pr-halcyon", "p-elena", "Low", "review", 3, 3],
    ] as const
  ).map(([title, project, assignee, priority, status, due, est], i) => ({
    id: `k${i + 1}`,
    title,
    project,
    assignee,
    priority,
    status: status as TaskStatus,
    est,
    due: at(due, 17),
    created: at(-6 - (i % 9)),
  }));
  const doneTitles = [
    "Persetujuan wireframe", "Demo sprint", "Perbaiki redirect login", "Set ikon v2", "Ilustrasi hero", "Catatan rilis",
    "Laporan uji beban", "Pembaruan panduan gaya", "Review naskah", "Halaman harga", "Slide kickoff", "Bug bash",
    "Laporan kegunaan", "Migrasi ke Postgres 17", "Moodboard brand", "Catatan retro", "Proses invoice", "Rencana pindah meja",
  ];
  for (let i = 0; i < 46; i++) {
    const pr = projects[i % projects.length];
    const who = pr.members[i % pr.members.length];
    const doneAt = at(-Math.floor(r0() * 88) - (i < 6 ? 0 : 1), 11 + Math.floor(r0() * 6), Math.floor(r0() * 60));
    tasks.push({
      id: `k${tasks.length + 1}`,
      title: doneTitles[i % doneTitles.length],
      project: pr.id,
      assignee: who,
      priority: (["High", "Medium", "Low"] as const)[i % 3],
      status: "done",
      est: 2 + (i % 7),
      due: doneAt + DAY,
      created: doneAt - (4 + (i % 9)) * DAY,
      doneAt,
    });
  }

  const desks: Desk[] = [];
  const fixed: Record<string, string> = { N1: "p-oliver", N2: "p-ines", N3: "p-seoyeon", N5: "p-priya", S1: "p-marco", S2: "p-daniel", S3: "p-luca", S4: "p-mei", S6: "p-kofi", Q1: "p-theo", Q2: "p-hanna" };
  const booked: Record<string, string> = { N4: "p-ama", N7: "p-yuna", S5: "p-jamal", S8: "p-samuel", N6: "p-camila", Q3: "p-andre" };
  (
    [
      ["North", 8, 4],
      ["South", 10, 5],
      ["Quiet", 4, 4],
    ] as const
  ).forEach(([zone, count, cols]) => {
    for (let i = 0; i < count; i++) {
      const id = `${zone[0]}${i + 1}`;
      desks.push({ id, zone, x: i % cols, y: Math.floor(i / cols), fixed: fixed[id], booked: booked[id] });
    }
  });
  const rooms = [
    { id: "rm-douro", name: "Siak", seats: 10, kit: ["Layar", "Video bar", "Papan tulis"], floor: "Lantai 2" },
    { id: "rm-ribeira", name: "Kampar", seats: 6, kit: ["Layar", "Papan tulis"], floor: "Lantai 2" },
    { id: "rm-foz", name: "Rokan", seats: 4, kit: ["Layar"], floor: "Lantai 1" },
    { id: "rm-booth", name: "Bilik telepon", seats: 1, kit: ["Panel akustik"], floor: "Lantai 1" },
  ];
  const bookings: Booking[] = [
    { id: "b1", room: "rm-douro", start: at(0, 9, 30), mins: 45, title: "Stand-up harian", by: "p-yuna" },
    { id: "b2", room: "rm-douro", start: at(0, 15, 0), mins: 60, title: "Review sprint LancangPay", by: "p-yuna" },
    { id: "b3", room: "rm-ribeira", start: at(0, 11, 0), mins: 90, title: "Workshop design token Catatku", by: "p-oliver" },
    { id: "b4", room: "rm-ribeira", start: at(0, 16, 30), mins: 30, title: "Wawancara · desainer senior", by: "p-valeria" },
    { id: "b5", room: "rm-foz", start: at(0, 14, 0), mins: 30, title: "1:1 Bayu / Yusuf", by: "p-marco" },
    { id: "b6", room: "rm-foz", start: at(0, 15, 30), mins: 60, title: "Review naskah Kampar", by: "p-camila" },
    { id: "b7", room: "rm-booth", start: at(0, 10, 0), mins: 30, title: "Telepon dengan Klinik Rumbai", by: "p-anjali" },
    { id: "b8", room: "rm-douro", start: at(1, 10, 0), mins: 60, title: "Go/no-go peluncuran Senapelan", by: "p-ama" },
  ];
  const kinds: [string, string, number][] = [
    ["Laptop", "MacBook Pro 14″ M4", 32999000],
    ["Monitor", "Studio Display 27″", 26999000],
    ["Ponsel", "HP uji · Samsung Galaxy S24", 12999000],
    ["Tablet", "iPad Air 11″", 10999000],
    ["Headset", "Jabra Evolve2 65", 4499000],
    ["Kamera", "Sony ZV-E10", 11499000],
  ];
  const assets: Asset[] = [];
  people.forEach((p, i) => {
    assets.push({ id: `a${assets.length + 1}`, name: kinds[0][1], kind: "Laptop", tag: `NT-${String(1040 + i)}`, holder: p.id, status: "in use", bought: at(-200 - ((i * 53) % 700)), value: kinds[0][2] });
  });
  [1, 2, 3, 4, 5, 1, 2, 4, 1, 3].forEach((k, i) => {
    const holder = i < 6 ? people[(i * 4 + 1) % people.length].id : undefined;
    assets.push({
      id: `a${assets.length + 1}`,
      name: kinds[k][1],
      kind: kinds[k][0],
      tag: `NT-${String(1100 + i)}`,
      holder,
      status: i === 7 ? "repair" : holder ? "in use" : "spare",
      bought: at(-120 - i * 47),
      value: kinds[k][2],
    });
  });
  const notices: State["notices"] = [
    { id: "n1", t: at(0, 15, 12), title: "Andi mengajukan cuti sehari", body: "Pribadi · Jum 11 Des", icon: "calendar", tone: "accent", read: false, href: "leave/requests" },
    { id: "n2", t: at(0, 14, 2), title: "8 timesheet menunggu", body: "Minggu ini · diajukan untuk disetujui", icon: "clipCheck", tone: "warn", read: false, href: "time/approvals" },
    { id: "n3", t: at(0, 9, 41), title: "Fajar absen masuk terlambat", body: "09.41 · shift reguler mulai 09.00", icon: "clock", tone: "warn", read: false, href: "attendance/today" },
    { id: "n4", t: at(-1, 17, 30), title: "Senapelan sudah 86% dari anggaran", body: "1.439 dari 1.680 jam · tenggat 18 hari lagi", icon: "alert", tone: "bad", read: true, href: "projects/budgets" },
    { id: "n5", t: at(-2, 10, 5), title: "Cuti bersama Natal", body: "Kantor tutup setengah hari · 24 Des", icon: "sun", tone: "info", read: true, href: "leave/holidays" },
  ];
  return {
    signedIn: true,
    me: "me",
    people,
    clients: CLIENT_SEED.map((c) => ({ ...c })),
    projects,
    entries,
    timers,
    presence,
    tasks,
    leave,
    holidays,
    desks,
    rooms,
    bookings,
    assets,
    notices,
    att,
    checkIn,
    hp,
    ip,
    ph,
    view: { range: "last30", team: "all" },
    prefs: { approvals: true, late: true, leave: true, budget: true, digest: true, sound: false },
    work: { day: 8, week: "Senin", idle: 10, rounding: 5, overtime: true },
    seq: { e: seq, k: tasks.length + 1, l: 16, b: 9, a: assets.length + 1, n: 6, pr: 9 },
  };
}

/* ------------------------------------------------------------------ */
/* Store: one mutable object, persisted to localStorage.               */
/* ------------------------------------------------------------------ */

const KEY = "ntadash:data";
function load(): State {
  if (typeof window === "undefined") return generate();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.entries && s.people && s.seq && s.hp && s.view) return s;
    }
  } catch {}
  return generate();
}

export let S: State = load();
let version = 0;
const subs = new Set<() => void>();

/** Mutate the state (optionally), persist it, and re-render subscribers. */
export function commit(fn?: (s: State) => void) {
  fn?.(S);
  version++;
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch {}
  subs.forEach((f) => f());
}
/** Re-render on any store change. */
export const useData = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => version,
    () => version,
  );
export function resetData() {
  const signedIn = S.signedIn;
  S = generate();
  S.signedIn = signedIn;
  commit();
}

/* ------------------------------------------------------------------ */
/* Selectors                                                            */
/* ------------------------------------------------------------------ */

export const person = (id?: string) => S.people.find((p) => p.id === id);
export const project = (id?: string) => S.projects.find((p) => p.id === id);
export const client = (id?: string) => S.clients.find((c) => c.id === id);
export const unreadCount = () => S.notices.filter((n) => !n.read).length;
export const greeting = (t = now()) => {
  const h = new Date(t).getHours();
  return h < 12 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
};
export const change = (a: number, b: number) => (b ? (a - b) / b : 0);
export const teamPeople = (team = S.view.team) => S.people.filter((p) => team === "all" || p.team === team);
export const timerOf = (id: string) => S.timers.find((t) => t.person === id);
export const RANGES: { id: RangeId; label: string }[] = [
  { id: "last7", label: "7 hari terakhir" },
  { id: "last30", label: "30 hari terakhir" },
  { id: "month", label: "Bulan ini" },
  { id: "lastmonth", label: "Bulan lalu" },
  { id: "last90", label: "90 hari terakhir" },
];
const span = (a: number, b: number) => {
  const out: number[] = [];
  for (let i = Math.max(0, a); i <= Math.min(119, b); i++) out.push(i);
  return out;
};
export function range(id: RangeId = S.view.range): Range {
  const t = new Date(TODAY);
  const month = new Date(t.getFullYear(), t.getMonth(), 1).getTime();
  const lastMonth = new Date(t.getFullYear(), t.getMonth() - 1, 1).getTime();
  const days =
    id === "last7" ? span(113, 119) : id === "last30" ? span(90, 119) : id === "last90" ? span(30, 119) : id === "month" ? span(dayIndex(month), 119) : span(dayIndex(lastMonth), dayIndex(month) - 1);
  const from = dayT(days[0]);
  const to = dayT(days[days.length - 1]);
  const o = { month: "short", day: "2-digit" } as const;
  return {
    from,
    to,
    days,
    label: `${new Date(from).toLocaleDateString("id-ID", o)} – ${new Date(to).toLocaleDateString("id-ID", { ...o, year: "numeric" })}`,
  };
}
/** The equally long period right before `r`. */
export function previous(r: Range): Range {
  const n = r.days.length;
  const days = span(r.days[0] - n, r.days[0] - 1);
  return { from: dayT(days[0] ?? 0), to: dayT(days[days.length - 1] ?? 0), days, label: "" };
}
/** Minutes the person's timer has been running. */
export const runningMins = (id: string, t = now()) => {
  const tm = timerOf(id);
  return tm ? Math.max(0, (t - tm.since) / 6e4) : 0;
};
/** Productive hours for a person on a day (today includes the running timer). */
export const hoursOn = (id: string, d: number) => (S.hp[id]?.[d] ?? 0) + (d === 119 ? runningMins(id) / 60 : 0);
export const idleOn = (id: string, d: number) => S.ip[id]?.[d] ?? 0;
export const todayMins = (id: string) => hoursOn(id, 119) * 60;
export function daily(r = range(), team = S.view.team) {
  const ppl = teamPeople(team);
  return r.days.map((d) => ({ d, t: dayT(d), productive: sum(ppl.map((p) => hoursOn(p.id, d))), idle: sum(ppl.map((p) => idleOn(p.id, d))) }));
}
export const trackedHours = (r = range(), team = S.view.team) => sum(daily(r, team).map((x) => x.productive));
export function productivity(r = range(), team = S.view.team) {
  let productive = 0;
  let idle = 0;
  let scheduled = 0;
  for (const p of teamPeople(team))
    for (const d of r.days) {
      const m = S.att[p.id]?.[d];
      productive += hoursOn(p.id, d);
      idle += idleOn(p.id, d);
      if (m === "P" || m === "L" || m === "R") {
        const sh = SHIFTS.find((s) => s.id === p.shift) ?? SHIFTS[1];
        scheduled += ((sh.end - sh.start) / 60) * (p.capacity / 40) * (d === 119 ? 0.8 : 1);
      }
    }
  const offline = Math.max(0, scheduled - productive - idle);
  const all = productive + idle + offline || 1;
  return { productive, idle, offline, share: { productive: productive / all, idle: idle / all, offline: offline / all } };
}
export function byProject(r = range(), team = S.view.team) {
  const live: Record<string, number> = {};
  if (r.days.includes(119))
    S.timers.forEach((t) => {
      if (team === "all" || person(t.person)?.team === team) live[t.project] = (live[t.project] ?? 0) + runningMins(t.person) / 60;
    });
  return S.projects
    .map((p) => {
      let h = sum(r.days.map((d) => S.ph[p.id]?.[d] ?? 0)) + (live[p.id] ?? 0);
      if (team !== "all") h *= p.members.filter((m) => person(m)?.team === team).length / (p.members.length || 1);
      return { project: p, h };
    })
    .sort((a, b) => b.h - a.h);
}
/** Hours logged before the 120-day window. */
const CARRY: Record<string, number> = {
  "pr-halcyon": 820,
  "pr-northwind": 330,
  "pr-ledgerly": 120,
  "pr-pulse": 60,
  "pr-marlow": 20,
  "pr-orchard": 0,
  "pr-atlas": 0,
  "pr-wren": 140,
};
/** Total hours spent on a project. */
export const spent = (id: string) =>
  sum(S.ph[id] ?? []) + sum(S.timers.filter((t) => t.project === id).map((t) => runningMins(t.person) / 60)) + (CARRY[id] ?? 0);
export const personHours = (id: string, r = range()) => sum(r.days.map((d) => hoursOn(id, d)));
export const mark = (id: string, d: number) => S.att[id]?.[d] ?? "-";
export const MARK_LABEL: Record<string, string> = {
  P: "Tepat waktu",
  L: "Terlambat",
  R: "Remote",
  V: "Cuti",
  A: "Tidak hadir",
  H: "Libur",
  W: "Akhir pekan",
  "-": "Belum bergabung",
};
/** Share of expected people who showed up on day `d`. */
export function attendanceRate(d: number, team = S.view.team) {
  let expected = 0;
  let came = 0;
  for (const p of teamPeople(team)) {
    const m = mark(p.id, d);
    if (m === "W" || m === "H" || m === "-" || m === "V") continue;
    expected++;
    if (m !== "A") came++;
  }
  return expected ? came / expected : 0;
}
export function onTimeRate(r = range(), team = S.view.team) {
  let came = 0;
  let onTime = 0;
  for (const p of teamPeople(team))
    for (const d of r.days) {
      const m = mark(p.id, d);
      if (m === "P" || m === "R") {
        came++;
        onTime++;
      } else if (m === "L") came++;
    }
  return came ? onTime / came : 0;
}
export const activePeople = (r = range(), team = S.view.team) => teamPeople(team).filter((p) => r.days.some((d) => hoursOn(p.id, d) > 0));
export const openTasks = () => S.tasks.filter((t) => t.status !== "done").sort((a, b) => a.due - b.due);
export const doneIn = (r = range()) => S.tasks.filter((t) => t.doneAt && t.doneAt >= r.from && t.doneAt < r.to + 864e5);
export const pendingLeave = () => S.leave.filter((l) => l.status === "pending");
/** Working days a leave request covers. */
export const leaveDays = (l: { from: number; to: number }) => {
  let n = 0;
  for (let t = startOfDay(l.from); t <= startOfDay(l.to); t = new Date(t).setDate(new Date(t).getDate() + 1))
    if (!isWeekend(t) && !S.holidays.some((h) => h.t === t && !h.half)) n++;
  return n;
};
export const annualUsed = (id: string, year = new Date(DEMO_NOW).getFullYear()) =>
  sum(S.leave.filter((l) => l.person === id && l.kind === "Tahunan" && l.status === "approved" && new Date(l.from).getFullYear() === year).map(leaveDays));
/** Timesheets waiting for approval, grouped by person and week. */
export function waitingSheets() {
  const map = new Map<string, { person: string; week: number; entries: Entry[] }>();
  S.entries
    .filter((e) => e.status === "pending")
    .forEach((e) => {
      const k = `${e.person}:${weekStart(e.start)}`;
      if (!map.has(k)) map.set(k, { person: e.person, week: weekStart(e.start), entries: [] });
      map.get(k)!.entries.push(e);
    });
  return [...map.values()].sort((a, b) => a.week - b.week || a.person.localeCompare(b.person));
}

/* ------------------------------------------------------------------ */
/* Actions                                                              */
/* ------------------------------------------------------------------ */

function addHours(pid: string, prId: string, start: number, mins: number) {
  const d = dayIndex(start);
  if (d < 0 || d > 119) return;
  const h = mins / 60;
  S.hp[pid][d] = round2((S.hp[pid][d] ?? 0) + h);
  S.ph[prId][d] = round2((S.ph[prId][d] ?? 0) + h);
}
export function startTimer(pid: string, prId: string, task: string) {
  if (!person(pid) || !project(prId)) return false;
  stopTimer(pid, { silent: true });
  commit((s) => {
    s.timers.push({ person: pid, project: prId, task: task.trim() || "General", since: now() });
    s.presence[pid] = { s: "working", since: now() };
    if (pid === s.me) {
      const a = s.att[pid];
      if (a.endsWith("-") || a.endsWith("A")) s.att[pid] = a.slice(0, -1) + "P";
    }
  });
  return true;
}
export function stopTimer(pid: string, { silent = false } = {}) {
  const tm = timerOf(pid);
  if (!tm) return null;
  const step = S.work.rounding || 1;
  const mins = Math.max(step, Math.round(runningMins(pid) / step) * step);
  const id = `e${S.seq.e++}`;
  const pr = project(tm.project)!;
  const apply = (s: State) => {
    s.timers = s.timers.filter((x) => x !== tm);
    s.entries.push({ id, person: pid, project: tm.project, task: tm.task, start: tm.since, mins, billable: pr.billable, status: "draft" });
    addHours(pid, tm.project, tm.since, mins);
    s.presence[pid] = { s: "offline", since: now() };
  };
  if (silent) apply(S);
  else commit(apply);
  return { id, mins };
}
export function logEntry(e: Omit<Entry, "id" | "status">) {
  if (!person(e.person) || !project(e.project) || !(e.mins > 0) || e.mins > 960) return null;
  const id = `e${S.seq.e++}`;
  commit((s) => {
    s.entries.push({ id, ...e, task: e.task.trim() || "General", status: "draft" });
    addHours(e.person, e.project, e.start, e.mins);
  });
  return id;
}
export function deleteEntry(id: string) {
  const i = S.entries.findIndex((e) => e.id === id);
  const e = S.entries[i];
  if (!e || e.status === "approved") return null;
  commit((s) => {
    s.entries.splice(i, 1);
    addHours(e.person, e.project, e.start, -e.mins);
  });
  return () =>
    commit((s) => {
      s.entries.splice(i, 0, e);
      addHours(e.person, e.project, e.start, e.mins);
    });
}
export function submitWeek(pid: string, week = THIS_WEEK) {
  const list = S.entries.filter((e) => e.person === pid && e.status === "draft" && weekStart(e.start) === week);
  if (!list.length) return 0;
  commit(() => list.forEach((e) => (e.status = "pending")));
  return list.length;
}
export function reviewWeek(pid: string, week: number, ok: boolean) {
  const list = S.entries.filter((e) => e.person === pid && e.status === "pending" && weekStart(e.start) === week);
  if (!list.length) return null;
  commit(() => list.forEach((e) => (e.status = ok ? "approved" : "rejected")));
  return () => commit(() => list.forEach((e) => (e.status = "pending")));
}
export function clockIn() {
  const me = S.me;
  commit((s) => {
    const a = s.att[me];
    const m = new Date(now()).getHours() * 60 + new Date(now()).getMinutes();
    const sh = SHIFTS.find((x) => x.id === person(me)!.shift)!;
    s.att[me] = a.slice(0, -1) + (m > sh.start + 10 ? "L" : "P");
    s.checkIn[me][119] = m;
    s.presence[me] = { s: "working", since: now() };
  });
}
export function setPresence(pid: string, st: State["presence"][string]["s"]) {
  if (st === "break" || st === "offline") stopTimer(pid, { silent: true });
  commit((s) => {
    s.presence[pid] = { s: st, since: now() };
  });
}
export function reviewLeave(id: string, ok: boolean) {
  const l = S.leave.find((x) => x.id === id);
  if (!l || l.status !== "pending") return null;
  commit(() => (l.status = ok ? "approved" : "declined"));
  return () => commit(() => (l.status = "pending"));
}
export function requestLeave(l: Omit<Leave, "id" | "status" | "asked">) {
  if (!person(l.person) || !(l.to >= l.from)) return null;
  const id = `l${S.seq.l++}`;
  commit((s) => {
    s.leave.unshift({ id, ...l, status: "pending", asked: now() });
  });
  return id;
}
export function deleteLeave(id: string) {
  const i = S.leave.findIndex((l) => l.id === id);
  const l = S.leave[i];
  if (!l) return null;
  commit((s) => {
    s.leave.splice(i, 1);
  });
  return () =>
    commit((s) => {
      s.leave.splice(i, 0, l);
    });
}
export function addTask(t: { title: string; project: string; assignee: string; due: number; priority: Task["priority"]; est: number; status?: TaskStatus }) {
  if (t.title.trim().length < 2 || !project(t.project) || !person(t.assignee)) return null;
  const id = `k${S.seq.k++}`;
  commit((s) => {
    s.tasks.push({ id, title: t.title.trim(), project: t.project, assignee: t.assignee, due: t.due, priority: t.priority, est: t.est, status: t.status ?? "todo", created: now() });
  });
  return id;
}
export function moveTask(id: string, status: TaskStatus) {
  const t = S.tasks.find((x) => x.id === id);
  if (!t || t.status === status) return null;
  const prev = t.status;
  const prevDone = t.doneAt;
  commit(() => {
    t.status = status;
    t.doneAt = status === "done" ? now() : undefined;
  });
  return () =>
    commit(() => {
      t.status = prev;
      t.doneAt = prevDone;
    });
}
export const toggleTask = (id: string) => {
  const t = S.tasks.find((x) => x.id === id);
  return t ? moveTask(id, t.status === "done" ? "todo" : "done") : null;
};
export function deleteTask(id: string) {
  const i = S.tasks.findIndex((t) => t.id === id);
  const t = S.tasks[i];
  if (!t) return null;
  commit((s) => {
    s.tasks.splice(i, 1);
  });
  return () =>
    commit((s) => {
      s.tasks.splice(i, 0, t);
    });
}
export function addPerson(p: { name: string; role: string; team: string; place: string; start: number; email: string; shift: Person["shift"]; photo?: string }) {
  const id = `p-${p.name.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}${S.people.length}`;
  commit((s) => {
    s.people.push({ id, ...p, capacity: 40, cost: 136000, manager: "me", phone: "+62 812 0000 0000", skills: [] });
    s.att[id] = "-".repeat(120);
    s.checkIn[id] = Array(120).fill(0);
    s.hp[id] = Array(120).fill(0);
    s.ip[id] = Array(120).fill(0);
    s.presence[id] = { s: "offline", since: now() };
  });
  return id;
}
export function addProject(p: { name: string; client: string; hue: Project["hue"]; budget: number; due: number; lead: string; billable: boolean }) {
  if (p.name.trim().length < 2 || !client(p.client) || !(p.budget > 0)) return null;
  const id = `pr-${S.seq.pr++}`;
  commit((s) => {
    s.projects.push({ id, ...p, name: p.name.trim(), status: "active", members: [p.lead], tasks: ["Kickoff", "Discovery", "Desain", "Build"] });
    s.ph[id] = Array(120).fill(0);
  });
  return id;
}
export function setProjectStatus(id: string, status: string) {
  commit(() => {
    const p = project(id);
    if (p) p.status = status;
  });
}
export function addClient(c: { name: string; contact: string; email: string; rate: number; city: string }) {
  const id = `c-${c.name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 10)}${S.clients.length}`;
  commit((s) => {
    s.clients.push({ id, ...c, since: now() });
  });
  return id;
}
export function bookDesk(id: string, who = S.me) {
  const d = S.desks.find((x) => x.id === id);
  if (!d || d.fixed || (d.booked && d.booked !== who)) return false;
  commit((s) => {
    s.desks.forEach((x) => {
      if (x.booked === who) x.booked = undefined;
    });
    d.booked = who;
  });
  return true;
}
export function releaseDesk(id: string) {
  commit(() => {
    const d = S.desks.find((x) => x.id === id);
    if (d) d.booked = undefined;
  });
}
export function bookRoom(b: { room: string; start: number; mins: number; title: string; by?: string }) {
  if (S.bookings.some((x) => x.room === b.room && b.start < x.start + x.mins * 6e4 && x.start < b.start + b.mins * 6e4) || b.mins <= 0 || !b.title.trim()) return null;
  const id = `b${S.seq.b++}`;
  commit((s) => {
    s.bookings.push({ id, room: b.room, start: b.start, mins: b.mins, title: b.title.trim(), by: b.by ?? s.me });
  });
  return id;
}
export function cancelBooking(id: string) {
  const i = S.bookings.findIndex((b) => b.id === id);
  const b = S.bookings[i];
  if (!b) return null;
  commit((s) => {
    s.bookings.splice(i, 1);
  });
  return () =>
    commit((s) => {
      s.bookings.splice(i, 0, b);
    });
}
export function assignAsset(id: string, holder?: string) {
  commit(() => {
    const a = S.assets.find((x) => x.id === id);
    if (a) {
      a.holder = holder;
      a.status = holder ? "in use" : "spare";
    }
  });
}
export function setAssetStatus(id: string, status: Asset["status"]) {
  commit(() => {
    const a = S.assets.find((x) => x.id === id);
    if (a) {
      a.status = status;
      if (status !== "in use") a.holder = undefined;
    }
  });
}
export function setShift(pid: string, shift: Person["shift"]) {
  commit(() => {
    const p = person(pid);
    if (p && SHIFTS.some((s) => s.id === shift)) p.shift = shift;
  });
}
export function setView(v: Partial<State["view"]>) {
  commit((s) => {
    Object.assign(s.view, v);
  });
}
export function readAllNotices() {
  commit((s) =>
    s.notices.forEach((n) => {
      n.read = true;
    }),
  );
}

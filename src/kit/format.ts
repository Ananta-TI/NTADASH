import { DAY, TODAY, now } from "./time";

const nf = new Intl.NumberFormat("id-ID");
const eurf = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const eur0f = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export const num = (n: number) => nf.format(Math.round(n));
export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits).replace(".", ",")}%`;
export const eur2 = (n: number) => eurf.format(Math.round(n * 100) / 100 + 0);
export const eur0 = (n: number) => eur0f.format(Math.round(n) + 0);
export const timeOf = (t: number) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
export const fmtDate = (t: number, year = false) => new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });
export const fmtDayLong = (t: number) => new Date(t).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
export const weekdayShort = (t: number) => new Date(t).toLocaleDateString("id-ID", { weekday: "short" });
/** "baru saja", "12 mnt lalu", "Kemarin, 17.30" … */
export function ago(t: number, ref = now()) {
  const d = Math.abs(ref - t);
  if (d < 45e3) return "baru saja";
  const m = Math.round(d / 6e4);
  const h = Math.round(d / 36e5);
  return m < 60
    ? `${m} mnt lalu`
    : h < 24 && t >= TODAY
      ? `${h} jam lalu`
      : t > ref
        ? fmtDate(t)
        : t >= TODAY - DAY
          ? `Kemarin, ${timeOf(t)}`
          : t >= TODAY - 6 * DAY
            ? `${weekdayShort(t)}, ${timeOf(t)}`
            : fmtDate(t);
}
export const initials = (name: string) =>
  name
    .replace(/&/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
export const toCsv = (rows: unknown[][]) =>
  rows
    .map((r) =>
      r
        .map((c) => {
          const s = String(c);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
/** 95 → "1h 35m" */
export const fmtMins = (mins: number) => {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  return h ? `${h}j ${m % 60}m` : m ? `${m}m` : "0j 0m";
};
/** 1234 → "1,234h" */
export const fmtH0 = (h: number) => `${num(h)}j`;
/** 7.25 → "7.3h" (whole hours from 100h up) */
export const fmtH1 = (h: number) => (h < 100 ? `${(Math.round(h * 10) / 10).toFixed(1).replace(".", ",")}j` : fmtH0(h));
/** ms → "1:02:03" */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1e3));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
/** minutes → "9:05" */
export const hm = (mins: number) => `${Math.floor(mins / 60)}:${String(Math.round(mins) % 60).padStart(2, "0")}`;
/** "1:30", "1h 30m", "90m" or "1.5" → minutes (NaN if unreadable). */
export function parseDur(input: string) {
  const s = input.trim().toLowerCase();
  let m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = s.replace(",", ".").match(/^(?:(\d+(?:\.\d+)?)\s*[hj])?\s*(?:(\d+)\s*m)?$/);
  if (m && (m[1] || m[2])) return Math.round(Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0));
  const n = s.replace(",", ".");
  return /^\d+(\.\d+)?$/.test(n) ? Math.round(Number(n) * 60) : NaN;
}
/** yyyy-mm-dd for <input type=date> */
export const isoDay = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** yyyy-mm-dd (+ hh:mm) → timestamp */
export const fromIsoDay = (s: string, h = 9, m = 0) => {
  const [y, mo, d] = s.split("-").map(Number);
  return y && mo && d ? new Date(y, mo - 1, d, h, m).getTime() : NaN;
};
export const prioLabel = (p: string) => ({ High: "Tinggi", Medium: "Sedang", Low: "Rendah" } as Record<string, string>)[p] ?? p;
const ST: Record<string, string> = {
  approved: "Disetujui", pending: "Menunggu", draft: "Draf", rejected: "Ditolak", declined: "Ditolak", submitted: "Diajukan",
  todo: "Akan dikerjakan", doing: "Dikerjakan", review: "Ditinjau", done: "Selesai",
  active: "Aktif", paused: "Dijeda", "in use": "Dipakai", spare: "Cadangan", repair: "Diperbaiki",
};
/** Display label for a stored status value. */
export const stLabel = (s: string) => ST[s] ?? s;

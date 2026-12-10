/* Demo clock. The studio's "now" is frozen at Thu 3 Dec 2026, 15:42 and then ticks
   forward in real time, so live timers keep running. Day indexes run 0…119, where 119 is today. */

export const DAY = 864e5;
const BOOTED = Date.now();
export const DEMO_NOW = new Date(2026, 11, 3, 15, 42, 0).getTime();
export const now = () => DEMO_NOW + (Date.now() - BOOTED);
export const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export const TODAY = startOfDay(DEMO_NOW);
/** Timestamp (midnight) of day index `i`. */
export const dayT = (i: number) => new Date(TODAY).setDate(new Date(TODAY).getDate() - (119 - i));
/** Day index of a timestamp. */
export const dayIndex = (t: number) => 119 - Math.round((TODAY - startOfDay(t)) / DAY);
/** A timestamp `offset` days from today at hh:mm. */
export const at = (offset: number, h = 9, m = 0) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + offset);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};
export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);
export const isWeekend = (t: number) => {
  const d = new Date(t).getDay();
  return d === 0 || d === 6;
};
/** Monday (midnight) of the week containing `t`. */
export const weekStart = (t: number) => {
  const d = new Date(startOfDay(t));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
};
export const THIS_WEEK = weekStart(DEMO_NOW);

/** mulberry32 */
export function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 1831565813) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

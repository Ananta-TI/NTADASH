"use client";

/* Appearance engine: palette, background tint, text scale, radius, glow… all derived with contrast checks. */

import { commit } from "./data";
import { reduced } from "./motion";

export const PALETTES = [
  { id: "graphite", name: "Grafit", primary: "#161616", secondary: "#d2d2cd", tint: "#ecece8" },
  { id: "pine", name: "Pinus", primary: "#1f4a3a", secondary: "#bfd6c8", tint: "#e8eee9" },
  { id: "harbour", name: "Pelabuhan", primary: "#1c3d63", secondary: "#bccfe6", tint: "#e8ecf1" },
  { id: "terracotta", name: "Terakota", primary: "#8b3a20", secondary: "#e6c9b8", tint: "#f1ece8" },
  { id: "ochre", name: "Oker", primary: "#5e430f", secondary: "#e6d39f", tint: "#f0ede4" },
];
export const BACKGROUNDS = [
  { id: "paper", name: "Kertas", tint: "#ecece8" },
  { id: "stone", name: "Batu", tint: "#dfe3ea" },
  { id: "sand", name: "Pasir", tint: "#f0e2c8" },
  { id: "sage", name: "Sage", tint: "#d6e7d6" },
  { id: "mist", name: "Kabut", tint: "#d4e6f0" },
  { id: "blush", name: "Merah muda", tint: "#f2dcd4" },
];
const TEXT_SCALE = { S: 0.9, M: 1, L: 1.12, XL: 1.25 } as const;
export type ThemeMode = "light" | "dark" | "system";
export type Appearance = {
  v: 1;
  theme: ThemeMode;
  preset: string;
  primary: string;
  secondary: string;
  tint: string;
  text: keyof typeof TEXT_SCALE;
  glow: number;
  head: "urbanist" | "oswald";
  surface: "glass" | "solid";
  radius: number;
  density: "comfortable" | "compact";
  ring: number;
  motion: "full" | "calm";
};
const P0 = PALETTES[0];
export const DEFAULTS: Appearance = {
  v: 1,
  theme: "light",
  preset: P0.id,
  primary: P0.primary,
  secondary: P0.secondary,
  tint: P0.tint,
  text: "M",
  glow: 0,
  head: "urbanist",
  surface: "solid",
  radius: 14,
  density: "comfortable",
  ring: 2,
  motion: "full",
};
const KEY = "ntadash:appearance";
export const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) =>
  `#${c
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
function lum(h: string) {
  const [r, g, b] = rgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a);
  const y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
function hsl(h: string): [number, number, number] {
  const [r, g, b] = rgb(h).map((v) => v / 255);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l * 100];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  return [(mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, s * 100, l * 100];
}
function fromHsl(h: number, s: number, l: number) {
  const S = s / 100;
  const L = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return hex([f(0) * 255, f(8) * 255, f(4) * 255]);
}
function ensure(c: string, bg: string, ratio = 4.5) {
  const to = lum(bg) < 0.2 ? "#ffffff" : "#000000";
  let x = c;
  for (let i = 0; i < 40 && contrast(x, bg) < ratio; i++) x = mix(x, to, 0.06);
  return x;
}
const inkOn = (bg: string, dark = "#141414", light = "#fafaf8") => (contrast(dark, bg) >= contrast(light, bg) ? dark : light);
function fillWithInk(c: string) {
  const ink = inkOn(c);
  const to = ink === "#141414" ? "#ffffff" : "#000000";
  let f = c;
  for (let i = 0; i < 30 && contrast(ink, f) < 4.5; i++) f = mix(f, to, 0.05);
  return { fill: f, ink };
}
/** Normalise any tint to the pale background tone the UI uses. */
export function normTint(c: string) {
  const [h, s] = hsl(c);
  return fromHsl(Math.round(h), Math.min(28, Math.round(s)), 92.2);
}
const cardSat = (s: number) => Math.min(14, Math.max(Math.min(s, 9), s * 0.55));
function surfaces(tint: string, mode: "light" | "dark") {
  const [h, s0] = hsl(normTint(tint));
  const s = Math.min(28, s0);
  const c = cardSat(s);
  return mode === "light"
    ? { bg: fromHsl(h, s, 88.6), frame: fromHsl(h, s * 0.7, 94.4), card: fromHsl(h, c * 0.6, 98.2), card2: fromHsl(h, c, 94.6), well: fromHsl(h, c, 91.6), ink: fromHsl(h, 6, 8.5), ink2: fromHsl(h, 5, 19), muted: fromHsl(h, 4, 40) }
    : { bg: fromHsl(h, s * 0.3, 3.6), frame: fromHsl(h, s * 0.28, 7), card: fromHsl(h, c * 0.4, 10.4), card2: fromHsl(h, c * 0.4, 14), well: fromHsl(h, c * 0.4, 17), ink: fromHsl(h, 6, 93), ink2: fromHsl(h, 5, 82), muted: fromHsl(h, 4, 65) };
}
function frameOf(tint: string, secondary: string, mode: "light" | "dark") {
  const base = surfaces(tint, mode).frame;
  const [h, s] = hsl(secondary);
  if (s < 10) return base;
  const ss = Math.min(24, s * 0.55);
  return mode === "light" ? fromHsl(h, ss, 93.4) : fromHsl(h, ss * 0.8, 7.5);
}
const clampN = (v: unknown, lo: number, hi: number, d: number, step = 1) => (typeof v === "number" && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v / step) * step)) : d);
const hexOr = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : d);
function sanitize(x: unknown): Appearance {
  if (!x || typeof x !== "object" || (x as { v?: number }).v !== 1) return { ...DEFAULTS };
  const t = x as Record<string, unknown>;
  const pick = <T>(v: unknown, list: T[], d: T) => (list.includes(v as T) ? (v as T) : d);
  return {
    v: 1,
    theme: pick(t.theme, ["light", "dark", "system"] as ThemeMode[], DEFAULTS.theme),
    preset: typeof t.preset === "string" && (t.preset === "custom" || PALETTES.some((p) => p.id === t.preset)) ? t.preset : DEFAULTS.preset,
    primary: hexOr(t.primary, DEFAULTS.primary),
    secondary: hexOr(t.secondary, DEFAULTS.secondary),
    tint: normTint(hexOr(t.tint, DEFAULTS.tint)),
    text: pick(t.text, ["S", "M", "L", "XL"] as Appearance["text"][], DEFAULTS.text),
    glow: clampN(t.glow, 0, 30, DEFAULTS.glow, 5),
    head: pick(t.head, ["urbanist", "oswald"] as Appearance["head"][], DEFAULTS.head),
    surface: pick(t.surface, ["glass", "solid"] as Appearance["surface"][], DEFAULTS.surface),
    radius: clampN(t.radius, 0, 20, DEFAULTS.radius, 2),
    density: pick(t.density, ["comfortable", "compact"] as Appearance["density"][], DEFAULTS.density),
    ring: clampN(t.ring, 2, 4, DEFAULTS.ring),
    motion: pick(t.motion, ["full", "calm"] as Appearance["motion"][], DEFAULTS.motion),
  };
}
const alpha = (c: string, a: number) =>
  `${c}${Math.round(a * 255)
    .toString(16)
    .padStart(2, "0")}`;
/** All CSS custom properties for an appearance in a given mode. */
export function cssVars(a: Appearance, mode: "light" | "dark"): Record<string, string> {
  const s = surfaces(a.tint, mode);
  const frame = frameOf(a.tint, a.secondary, mode);
  const [h, sat] = hsl(normTint(a.tint));
  const darkPrimary = lum(a.primary) < 0.03 ? fromHsl(h, Math.min(sat, 20) * 0.5, 91) : ensure(mix(a.primary, "#ffffff", 0.3), s.card, 5);
  const acc = fillWithInk(mode === "light" ? a.primary : darkPrimary);
  const c = acc.fill;
  const sec = mode === "light" ? a.secondary : mix(a.secondary, s.card, 0.72);
  const muted = ensure(s.muted, s.card2, 4.6);
  return {
    "--bg": s.bg,
    "--frame": frame,
    "--card": s.card,
    "--card-2": s.card2,
    "--well": s.well,
    "--ink": s.ink,
    "--ink-2": s.ink2,
    "--muted": muted,
    "--card-glass": `rgba(${parseInt(s.card.slice(1, 3), 16)}, ${parseInt(s.card.slice(3, 5), 16)}, ${parseInt(s.card.slice(5, 7), 16)}, 0.7)`,
    "--accent": c,
    "--accent-hi": mix(c, lum(c) > 0.4 ? "#000000" : "#ffffff", 0.14),
    "--accent-ink": acc.ink,
    "--accent-soft": mix(s.card, c, mode === "light" ? 0.08 : 0.16),
    "--accent-text": ensure(c, s.card, 4.5),
    "--accent-2": sec,
    "--accent-2-ink": inkOn(sec),
    "--accent-2-soft": mix(s.card, sec, mode === "light" ? 0.45 : 0.5),
    "--accent-2-line": ensure(mode === "light" ? mix(a.secondary, "#000000", 0.25) : mix(a.secondary, "#ffffff", 0.1), s.card, 3),
    "--text-scale": String(TEXT_SCALE[a.text]),
    "--glow": a.glow ? `0 6px ${Math.round(10 + a.glow)}px ${alpha(c, (a.glow / 30) * 0.7)}` : "0 0 0 transparent",
    "--font-head": a.head === "oswald" ? "var(--font-oswald), 'Oswald', var(--font)" : "var(--font)",
    "--radius": `${a.radius}px`,
    "--radius-sm": `${a.radius / 2}px`,
    "--ring-w": `${a.ring}px`,
  };
}
/** True when the accent would be hard to see on cards or the frame. */
export const lowContrast = (primary: string, tint: string, mode: "light" | "dark", secondary = DEFAULTS.secondary) => {
  const v = cssVars({ ...DEFAULTS, primary, tint, secondary }, mode);
  return contrast(v["--accent"], v["--card"]) < 3 || contrast(v["--accent"], v["--frame"]) < 3;
};
export const presetOf = (a: Appearance) => PALETTES.find((p) => p.primary === a.primary && p.secondary === a.secondary)?.id ?? "custom";
export const backgroundOf = (tint: string) => BACKGROUNDS.find((b) => normTint(b.tint) === normTint(tint))?.id ?? "custom";
export const resolveMode = (t: ThemeMode): "light" | "dark" => (t === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t);

export function applyVars(a: Appearance, mode = resolveMode(a.theme)) {
  const root = document.documentElement;
  Object.entries(cssVars(a, mode)).forEach(([k, v]) => root.style.setProperty(k, v));
  root.dataset.surface = a.surface;
  root.dataset.density = a.density;
  root.dataset.motion = a.motion;
}
let current: Appearance = { ...DEFAULTS };
export const getAppearance = () => current;
export function loadAppearance() {
  try {
    current = sanitize(JSON.parse(localStorage.getItem(KEY) || "null"));
  } catch {
    current = { ...DEFAULTS };
  }
  return current;
}
let saveT: ReturnType<typeof setTimeout> | null = null;
/** Remember `a`; with `live` set (a drag in progress) keep it in memory only. */
export function saveAppearance(a: Appearance, live?: unknown) {
  current = a;
  if (live) return;
  if (saveT) clearTimeout(saveT);
  saveT = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...a, vars: cssVars(a, resolveMode(a.theme)) }));
    } catch {}
  }, 200);
}
export function resetAppearance() {
  current = { ...DEFAULTS };
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
/** Apply (and save) an appearance; a theme flip from a button grows as a circle out of it. */
export function setAppearance(a: Appearance, from?: Element | null) {
  const root = document.documentElement;
  const mode = resolveMode(a.theme);
  const run = () => {
    root.dataset.theme = mode;
    applyVars(a, mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", cssVars(a, mode)["--frame"]);
    commit();
  };
  saveAppearance(a);
  if (root.dataset.theme === mode || !from) return run();
  const vt = (document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void> } }).startViewTransition;
  if (!vt || reduced()) return run();
  const r = from.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  vt.call(document, run)
    .ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] }, { duration: 1200, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" });
    })
    .catch(() => {});
}
export const setTheme = (t: ThemeMode, from?: Element | null) => setAppearance({ ...getAppearance(), theme: t }, from ?? null);
export const isDark = () => document.documentElement.dataset.theme === "dark";


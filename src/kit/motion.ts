"use client";

/* Motion kit: every entrance, count-up and sliding indicator in Horalo goes through here. */

import { gsap } from "gsap";
import { Flip } from "gsap/Flip";

if (typeof window !== "undefined") {
  gsap.registerPlugin(Flip);
  gsap.ticker.lagSmoothing(34, 16);
  // Dev-only handle for inspecting and fast-forwarding animations from the console.
  if (process.env.NODE_ENV === "development") (window as unknown as { __gsap: typeof gsap }).__gsap = gsap;
}
export { gsap, Flip };

const mq = (q: string) => (typeof window === "undefined" ? ({ matches: false } as MediaQueryList) : matchMedia(q));
const reduceMq = mq("(prefers-reduced-motion: reduce)");
const hoverMq = mq("(hover: hover) and (pointer: fine)");
const phoneMq = mq("(max-width: 760px)");

/** True when motion should be skipped (OS setting or Appearance › Motion: calm). */
export const reduced = () => reduceMq.matches || (typeof document !== "undefined" && document.documentElement.dataset.motion === "calm");
/** Duration helper: 0 when motion is reduced. */
export const dur = (s: number) => (reduced() ? 0 : s);
export const isPhone = () => phoneMq.matches;
export const qsa = <T extends Element = HTMLElement>(root: ParentNode, sel: string) => [...root.querySelectorAll<T>(sel)];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Splits a heading into word/char spans (once per text). */
function splitChars(el: HTMLElement) {
  const text = el.dataset.text ?? el.textContent ?? "";
  if (el.dataset.split === text) return qsa(el, ".ch");
  el.setAttribute("aria-label", text);
  el.innerHTML = text
    .trim()
    .split(" ")
    .map((w) => `<span class="word" aria-hidden="true">${[...w].map((c) => `<span class="ch">${esc(c)}</span>`).join("")}</span>`)
    .join(" ");
  el.dataset.split = text;
  return qsa(el, ".ch");
}
/** Page title reveal: each letter rises out of its word. */
export function revealTitle(el: HTMLElement | null, delay = 0) {
  if (!el) return gsap.timeline();
  return gsap.fromTo(
    splitChars(el),
    { yPercent: 115, rotation: 6 },
    { yPercent: 0, rotation: 0, duration: dur(0.85), ease: "power4.out", stagger: dur(0.022), delay: dur(delay), clearProps: "transform" },
  );
}

const SLOW = 1.5;
const ROWS = "tbody tr, .mini li, .drow, .row-set, .hbars__row, .formlines li";
const tileFrom = (i: number) => ({ opacity: 0, y: 30, rotation: i % 2 ? 1.6 : -1.6, scale: 0.97 });

function enter(el: Element, kind: string, delay: number, i: number, late: boolean) {
  if (isPhone())
    return gsap.fromTo(
      el,
      { opacity: 0, y: late ? 14 : 0 },
      { opacity: 1, y: 0, duration: dur((late ? 0.7 : 0.55) * SLOW), ease: late ? "expo.out" : "sine.out", delay: dur(delay), clearProps: "transform,opacity" },
    );
  if (kind === "tile")
    return gsap.fromTo(el, tileFrom(i), { opacity: 1, y: 0, rotation: 0, scale: 1, duration: dur(0.85 * SLOW), ease: "back.out(1.15)", delay: dur(delay), clearProps: "transform,opacity" });
  return cardIn(el, delay);
}
function cardIn(el: Element, delay: number) {
  const tl = gsap.timeline({ delay: dur(delay) });
  tl.fromTo(
    el,
    { y: 34, scale: 0.962, rotationX: 9, transformPerspective: 1100, transformOrigin: "50% 0%" },
    { y: 0, scale: 1, rotationX: 0, duration: dur(1.05 * SLOW), ease: "expo.out", clearProps: "transform", overwrite: "auto" },
    0,
  );
  tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: dur(0.5 * SLOW), ease: "power2.out", clearProps: "opacity" }, 0);
  return tl;
}
/** Delay per element: rows of cards cascade top-to-bottom, left-to-right. */
function cascade(els: Element[], rowStep = 0.075 * SLOW, colStep = 0.055 * SLOW, max = 0.6 * SLOW) {
  const sorted = els.map((el) => ({ el, r: el.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left);
  let row = -1;
  let top = -Infinity;
  let col = 0;
  const out = new Map<Element, number>();
  for (const it of sorted) {
    if (it.r.top - top > 40) {
      row++;
      top = it.r.top;
      col = 0;
    } else col++;
    out.set(it.el, Math.min(max, row * rowStep + col * colStep));
  }
  return out;
}

let io: IntersectionObserver | null = null;
function revealLate(els: HTMLElement[]) {
  const delays = cascade(els, 0.07 * SLOW, 0.06 * SLOW, 0.35 * SLOW);
  els.forEach((el, i) => {
    const kind = el.dataset.wait || "card";
    delete el.dataset.wait;
    const d = delays.get(el) ?? 0;
    enter(el, kind, d, i, true);
    gsap.delayedCall(dur(d + 0.05 * SLOW), () => el.dispatchEvent(new Event("seen")));
    const rows = qsa(el, ROWS).slice(0, 24);
    if (rows.length)
      gsap.fromTo(rows, { opacity: 0 }, { opacity: 1, duration: dur(0.45 * SLOW), ease: "sine.out", stagger: dur(0.03 * SLOW), delay: dur(d + 0.2 * SLOW), clearProps: "opacity" });
  });
}
function waitForView(el: HTMLElement, kind: string) {
  el.dataset.wait = kind;
  gsap.set(el, { opacity: 0 });
  io ??= new IntersectionObserver(
    (list) => {
      const seen = list.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement);
      seen.forEach((t) => io!.unobserve(t));
      if (seen.length) revealLate(seen);
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.01 },
  );
  io.observe(el);
}
/** Stop waiting on everything inside `root` (before a view swaps out). */
export function cancelWaits(root: Element) {
  qsa(root, "[data-wait]").forEach((el) => {
    io?.unobserve(el);
    delete el.dataset.wait;
    gsap.set(el, { clearProps: "opacity" });
  });
}
const belowFold = (el: Element) => el.getBoundingClientRect().top > innerHeight * 0.92;

/** Reveal a set of cards/tiles. Those below the fold wait until they scroll in. */
export function reveal(els: Element[], kind: "card" | "tile" = "card", delay = 0) {
  const tl = gsap.timeline();
  const set = new Set(els);
  const todo = (els as HTMLElement[]).filter((el) => !el.dataset.wait && !gsap.isTweening(el) && ![...set].some((o) => o !== el && o.contains(el)));
  if (!todo.length || reduced()) return tl;
  const now = todo.filter((el) => !belowFold(el));
  const later = todo.filter(belowFold);
  const delays = cascade(now);
  now.forEach((el, i) => tl.add(enter(el, kind, delay + (isPhone() ? Math.min(0.3 * SLOW, i * 0.035 * SLOW) : delays.get(el)!), i, false), 0));
  later.forEach((el) => waitForView(el, kind));
  return tl;
}
export const revealCards = (els: Element[], { delay = 0 } = {}) => reveal(els, "card", delay);
/** Gentle fade for small things (rows, chips). */
export function fadeIn(els: Element[], { stagger = 0.03, delay = 0.18 } = {}) {
  const todo = els.filter((el) => !el.closest("[data-wait]") && !belowFold(el));
  return todo.length
    ? gsap.fromTo(todo, { opacity: 0 }, { opacity: 1, duration: dur(0.45 * SLOW), ease: "sine.out", stagger: dur(Math.min(stagger, 0.03) * SLOW), delay: dur(delay * SLOW), clearProps: "opacity" })
    : gsap.timeline();
}
/** Run `fn` once the element's card has been revealed. */
export function whenSeen(el: Element | null, fn: () => void) {
  if (!el) return;
  queueMicrotask(() => {
    const w = el.closest("[data-wait]");
    if (w) w.addEventListener("seen", fn, { once: true });
    else fn();
  });
}
export function popIn(els: gsap.TweenTarget, { from = 0.6, delay = 0, stagger = 0.05 } = {}) {
  if (!els || reduced()) return;
  gsap.fromTo(els, { scale: from, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: "back.out(3)", delay, stagger, overwrite: "auto", clearProps: "transform,opacity" });
}

const counters = new WeakMap<Element, { v: number }>();
/** Count a number up (or down) inside `el`. */
export function countTo(el: Element | null, to: number, fmt: (n: number) => string, { duration = 1.2, delay = 0, from }: { duration?: number; delay?: number; from?: number } = {}) {
  if (!el) return;
  let st = counters.get(el);
  if (!st) counters.set(el, (st = { v: from ?? 0 }));
  if (from !== undefined) st.v = from;
  gsap.killTweensOf(st);
  if (reduced() || !duration || st.v === to) {
    st.v = to;
    el.textContent = fmt(to);
    return;
  }
  const s = st;
  el.textContent = fmt(s.v);
  gsap.to(s, { v: to, duration, delay, ease: "power3.out", onUpdate: () => void (el.textContent = fmt(s.v)), onComplete: () => void (el.textContent = fmt(to)) });
}
/** Little press bounce for the icon inside a button. */
export function bump(el: Element | null) {
  if (!el || reduced()) return;
  gsap.fromTo(el.querySelector("svg") ?? el, { scale: 0.7 }, { scale: 1, duration: 0.55, ease: "back.out(3)", overwrite: true });
}
/** "No" shake for invalid forms. */
export function shake(el: Element | null) {
  if (!el || reduced()) return;
  gsap.fromTo(el, { x: 0 }, { keyframes: { x: [0, -8, 7, -5, 3, 0] }, duration: 0.42, ease: "power2.out", clearProps: "transform" });
}

type Magnet = HTMLElement & { __mag?: boolean; __lift?: boolean };
/** `.magnetic` elements lean toward the pointer. */
export function magnetic(root: ParentNode = document) {
  if (!hoverMq.matches) return;
  qsa<Magnet>(root, ".magnetic").forEach((el) => {
    if (el.__mag) return;
    el.__mag = true;
    const x = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
    const y = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
    el.addEventListener("pointermove", (e) => {
      if (reduced()) return;
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * 0.2);
      y((e.clientY - r.top - r.height / 2) * 0.28);
    });
    el.addEventListener("pointerleave", () => {
      x(0);
      y(0);
    });
  });
}
/** Set once the shell has finished its entrance, so hover lifts don't fight it. */
export const shellReady = { v: false };
/** `[data-lift]` cards rise a few px on hover. */
export function lift(root: ParentNode = document, by = -4) {
  if (!hoverMq.matches) return;
  qsa<Magnet>(root, "[data-lift]").forEach((el) => {
    if (el.__lift) return;
    el.__lift = true;
    el.addEventListener("pointerenter", () => {
      if (!reduced() && shellReady.v) gsap.to(el, { y: by, duration: 0.45, ease: "power3.out", overwrite: "auto" });
    });
    el.addEventListener("pointerleave", () => {
      if (shellReady.v) gsap.to(el, { y: 0, duration: 0.5, ease: "power3.out", overwrite: "auto", clearProps: "transform" });
    });
  });
}

const frameQueue = new Set<() => void>();
if (typeof window !== "undefined")
  gsap.ticker.add(() => {
    if (!frameQueue.size) return;
    const list = [...frameQueue];
    frameQueue.clear();
    list.forEach((f) => f());
  });
/** Run once on the next GSAP tick (deduped). */
export const nextFrame = (f: () => void) => void frameQueue.add(f);

type Inset = { t: number; r: number; b: number; l: number };
type PillEl = HTMLElement & { __e?: Inset; __st?: Inset };
/**
 * Slides an indicator (a full-size layer clipped with `inset()`) onto `target`.
 * The leading edge moves first and the trailing edge catches up, like a stretchy pill.
 */
export function movePill(pill: HTMLElement | null, target: Element | null | undefined, { animate = true, radius = 13, line = false } = {}) {
  if (!pill) return;
  const host = pill.parentElement!;
  const t = target as HTMLElement | null;
  if (!t || !t.offsetWidth) {
    gsap.set(pill, { opacity: 0 });
    return;
  }
  const cs = getComputedStyle(host);
  const W = /auto|scroll/.test(cs.overflowX) && host.scrollWidth > host.clientWidth ? host.scrollWidth : host.offsetWidth;
  const H = /auto|scroll/.test(cs.overflowY) && host.scrollHeight > host.clientHeight ? host.scrollHeight : host.offsetHeight;
  let l = 0;
  let tp = 0;
  let n: HTMLElement | null = t;
  while (n && n !== host) {
    l += n.offsetLeft;
    tp += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  if (n !== host) {
    const a = t.getBoundingClientRect();
    const b = host.getBoundingClientRect();
    l = a.left - b.left + host.scrollLeft;
    tp = a.top - b.top + host.scrollTop;
  }
  const end: Inset = line ? { l, r: W - (l + t.offsetWidth), t: 0, b: 0 } : { l, r: W - (l + t.offsetWidth), t: tp, b: H - (tp + t.offsetHeight) };
  if (W === host.offsetWidth) pill.style.removeProperty("width");
  else pill.style.width = `${W}px`;
  if (!line && H !== host.offsetHeight) pill.style.height = `${H}px`;
  else pill.style.removeProperty("height");
  const clip = (s: Inset) => `inset(${s.t}px ${s.r}px ${s.b}px ${s.l}px round ${radius}px)`;
  const p = pill as PillEl;
  const prev = p.__e;
  const same = (a: Inset, b: Inset) => Math.abs(a.l - b.l) < 1 && Math.abs(a.r - b.r) < 1 && Math.abs(a.t - b.t) < 1 && Math.abs(a.b - b.b) < 1;
  if (!animate && prev && same(prev, end) && p.__st && gsap.isTweening(p.__st)) return;
  p.__e = end;
  if (!animate || reduced() || !prev || Number(gsap.getProperty(pill, "opacity")) === 0) {
    gsap.killTweensOf(p.__st ?? {});
    p.__st = { ...end };
    gsap.set(pill, { clipPath: clip(end), opacity: 1 });
    return;
  }
  const st = p.__st ?? { ...prev };
  p.__st = st;
  gsap.killTweensOf(st);
  const vertical = Math.abs(end.t - prev.t) > Math.abs(end.l - prev.l);
  const forward = vertical ? end.t > prev.t : end.l > prev.l;
  const [lead, trail] = vertical ? (forward ? (["b", "t"] as const) : (["t", "b"] as const)) : forward ? (["r", "l"] as const) : (["l", "r"] as const);
  const cross = vertical ? (["l", "r"] as const) : (["t", "b"] as const);
  const upd = () => void gsap.set(pill, { clipPath: clip(st) });
  gsap.to(st, { [lead]: end[lead], duration: 0.36, ease: "power3.out", onUpdate: upd });
  gsap.to(st, { [trail]: end[trail], duration: 0.55, ease: "power3.inOut", onUpdate: upd });
  gsap.to(st, { [cross[0]]: end[cross[0]], [cross[1]]: end[cross[1]], duration: 0.45, ease: "power3.inOut", onUpdate: upd });
}

"use client";

/* Overlay stack: drawers, modals, popovers and toasts, all animated with GSAP. */

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { useData } from "./data";
import { Icon, type IconName } from "./icon";
import { dur, gsap, reduced } from "./motion";

type Render = (close: () => void) => ReactNode;
export type Layer = {
  id: number;
  kind: "drawer" | "modal" | "pop";
  title?: ReactNode;
  sub?: ReactNode;
  render: Render;
  foot?: Render;
  wide?: boolean;
  label?: string;
  className?: string;
  align?: "start" | "end";
  anchor: HTMLElement;
  onClose?: () => void;
  closing?: boolean;
  untrap?: () => void;
};

let stack: Layer[] = [];
let seq = 1;
const subs = new Set<() => void>();
const emit = () => {
  stack = [...stack];
  subs.forEach((f) => f());
};
const useStack = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => stack,
    () => stack,
  );
const narrow = () => innerWidth <= 760;

function open(l: Omit<Layer, "id" | "anchor"> & { anchor?: HTMLElement }) {
  const id = seq++;
  if (l.kind === "pop") stack = stack.filter((x) => x.kind !== "pop");
  stack.push({ ...l, id, anchor: l.anchor ?? (document.activeElement as HTMLElement) });
  emit();
  return () => closeLayer(id);
}
/** Start closing a layer (the top one when no id is given). */
export function closeLayer(id?: number) {
  const l = id === undefined ? stack[stack.length - 1] : stack.find((x) => x.id === id);
  if (!l || l.closing) return;
  l.closing = true;
  emit();
}
const remove = (id: number) => {
  const l = stack.find((x) => x.id === id);
  stack = stack.filter((x) => x.id !== id);
  emit();
  l?.untrap?.();
  l?.onClose?.();
  if (l?.anchor?.isConnected && l.kind !== "pop") l.anchor.focus({ preventScroll: true });
};
export const closeAll = () => stack.forEach((l) => closeLayer(l.id));
export const closePops = () => stack.filter((l) => l.kind === "pop").forEach((l) => closeLayer(l.id));
export const hasLayer = () => stack.some((l) => l.kind !== "pop");

export type DrawerOpts = { title: ReactNode; sub?: ReactNode; body: Render; foot?: Render; onClose?: () => void };
export const openDrawer = (o: DrawerOpts) => open({ kind: "drawer", title: o.title, sub: o.sub, render: o.body, foot: o.foot, onClose: o.onClose });
export const openModal = (o: DrawerOpts & { wide?: boolean; label?: string }) =>
  open({ kind: "modal", title: o.title, sub: o.sub, render: o.body, foot: o.foot, wide: o.wide, onClose: o.onClose, label: o.label });
export const openPop = (anchor: HTMLElement, render: Render, o: { align?: "start" | "end"; className?: string; label?: string } = {}) => open({ kind: "pop", render, anchor, ...o });

export type MenuItem = { label?: ReactNode; icon?: IconName; kbd?: string; danger?: boolean; run?: () => void; sep?: boolean; head?: string };
export function openMenu(anchor: HTMLElement, items: MenuItem[], o: { align?: "start" | "end"; label?: string } = {}) {
  return openPop(
    anchor,
    (close) => (
      <div role="menu" aria-label={o.label ?? "Menu"}>
        {items.map((it, i) =>
          it.sep ? (
            <div key={i} className="menu__sep" />
          ) : it.head ? (
            <div key={i} className="menu__label">
              {it.head}
            </div>
          ) : (
            <button
              key={i}
              type="button"
              role="menuitem"
              className={`menu__item${it.danger ? " menu__item--danger" : ""}`}
              onClick={() => {
                close();
                it.run?.();
              }}
            >
              {it.icon && <Icon name={it.icon} />}
              {it.label}
              {it.kbd && <span className="kbd">{it.kbd}</span>}
            </button>
          ),
        )}
      </div>
    ),
    o,
  );
}
/** Promise-based confirm dialog. */
export function confirmDialog(o: { title: string; body: ReactNode; ok: string; danger?: boolean }) {
  return new Promise<boolean>((resolve) => {
    let ok = false;
    openModal({
      title: o.title,
      label: o.title,
      onClose: () => resolve(ok),
      body: () => (
        <p className="muted" style={{ fontSize: "var(--fs-base)" }}>
          {o.body}
        </p>
      ),
      foot: (close) => (
        <>
          <button type="button" className="btn" onClick={close}>
            Batal
          </button>
          <button
            type="button"
            className={`btn ${o.danger ? "btn--dark" : "btn--primary"}`}
            onClick={() => {
              ok = true;
              close();
            }}
            data-autofocus
          >
            {o.ok}
          </button>
        </>
      ),
    });
  });
}

/* ---------------- Toasts ---------------- */

type Toast = { id: number; text: ReactNode; warn?: boolean; undo?: (() => void) | null; closing?: boolean };
let toasts: Toast[] = [];
const tsubs = new Set<() => void>();
const temit = () => {
  toasts = [...toasts];
  tsubs.forEach((f) => f());
};
export function toast(text: ReactNode, o: { warn?: boolean; undo?: (() => void) | null } = {}) {
  const id = seq++;
  toasts.forEach((t) => (t.closing = true));
  toasts = [...toasts, { id, text, ...o }];
  temit();
  gsap.delayedCall(o.undo ? 5.5 : 3.2, () => dismiss(id));
}
const dismiss = (id: number) => {
  const t = toasts.find((x) => x.id === id);
  if (t && !t.closing) {
    t.closing = true;
    temit();
  }
};
function ToastView({ t }: { t: Toast }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    gsap.fromTo(ref.current, { y: 30, opacity: 0, scale: 0.94 }, { y: 0, opacity: 1, scale: 1, duration: dur(0.5), ease: "back.out(1.8)", clearProps: "transform,opacity" });
  }, []);
  useLayoutEffect(() => {
    if (t.closing)
      gsap.to(ref.current, {
        y: 16,
        opacity: 0,
        duration: dur(0.25),
        ease: "power2.in",
        onComplete: () => {
          toasts = toasts.filter((x) => x.id !== t.id);
          temit();
        },
      });
  }, [t.closing, t.id]);
  return (
    <div className={`toast${t.warn ? " is-warn" : ""}`} ref={ref} role="status">
      <Icon name={t.warn ? "alert" : "check"} />
      <span>{t.text}</span>
      {t.undo && (
        <button
          type="button"
          onClick={() => {
            t.undo!();
            dismiss(t.id);
          }}
        >
          Urungkan
        </button>
      )}
    </div>
  );
}

/* ---------------- Sheet drag (phones) ---------------- */

function useSheetDrag(panel: RefObject<HTMLDivElement | null>, onClose: () => void) {
  let y0 = 0;
  let t0 = 0;
  let on = false;
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (!narrow() || (e.target as Element).closest("button, a, input, select, textarea")) return;
      on = true;
      y0 = e.clientY;
      t0 = performance.now();
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!on || !panel.current) return;
      const d = Math.max(0, e.clientY - y0);
      gsap.set(panel.current, { y: d });
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      if (!on || !panel.current) return;
      on = false;
      const d = e.clientY - y0;
      const v = d / Math.max(1, performance.now() - t0);
      if (d > panel.current.offsetHeight / 3 || (d > 40 && v > 0.6)) onClose();
      else gsap.to(panel.current, { y: 0, duration: dur(0.5), ease: "back.out(1.6)", clearProps: "transform" });
    },
    onPointerCancel: () => {
      on = false;
      if (panel.current) gsap.to(panel.current, { y: 0, duration: dur(0.4), clearProps: "transform" });
    },
  };
}
function Grip({ panel, onClose }: { panel: RefObject<HTMLDivElement | null>; onClose: () => void }) {
  return (
    <div className="sheet__grip" aria-hidden="true" {...useSheetDrag(panel, onClose)}>
      <i />
    </div>
  );
}

/* ---------------- Focus trap ---------------- */

const traps: HTMLElement[] = [];
const inerted = new Set<HTMLElement>();
function applyInert() {
  inerted.forEach((el) => (el.inert = false));
  inerted.clear();
  const top = traps[traps.length - 1];
  for (let n: HTMLElement | null = top ?? null; n && n !== document.body; n = n.parentElement)
    for (const sib of n.parentElement?.children ?? []) {
      if (sib === n || !(sib instanceof HTMLElement) || sib.inert || sib.matches(".toasts, script, style")) continue;
      sib.inert = true;
      inerted.add(sib);
    }
}
function trapFocus(el: HTMLElement) {
  traps.push(el);
  applyInert();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    traps.splice(traps.indexOf(el), 1);
    applyInert();
  };
}
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
if (typeof document !== "undefined")
  document.addEventListener("keydown", (e) => {
    const top = traps[traps.length - 1];
    if (e.key !== "Tab" || !top) return;
    const els = [...top.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.getClientRects().length && !x.closest("[inert]"));
    if (!els.length) {
      e.preventDefault();
      return;
    }
    const first = els[0];
    const last = els[els.length - 1];
    const a = document.activeElement;
    if (!top.contains(a)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && a === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && a === last) {
      e.preventDefault();
      first.focus();
    }
  });
function focusFirst(el: HTMLElement | null) {
  if (!el) return;
  (el.querySelector<HTMLElement>("[data-autofocus]") ?? el.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea, button:not([data-skipfocus])") ?? el).focus({ preventScroll: true });
}

/* ---------------- Views ---------------- */

function DrawerView({ l }: { l: Layer }) {
  useData();
  const wrap = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => ((l.untrap = trapFocus(wrap.current!)), l.untrap), [l]);
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const close = () => closeLayer(l.id);
  useLayoutEffect(() => {
    const phone = narrow();
    gsap.fromTo(scrim.current, { opacity: 0 }, { opacity: 1, duration: dur(0.3) });
    gsap.fromTo(panel.current, phone ? { yPercent: 100 } : { xPercent: 104 }, { xPercent: 0, yPercent: 0, duration: dur(0.6), ease: "expo.out", clearProps: "transform" });
    const kids = panel.current?.querySelectorAll(".drawer__body > *");
    if (kids?.length && !reduced())
      gsap.fromTo(kids, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, delay: 0.12, stagger: 0.04, ease: "power3.out", clearProps: "transform,opacity" });
    panel.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (!l.closing) return;
    const phone = narrow();
    gsap.to(scrim.current, { opacity: 0, duration: dur(0.25) });
    gsap.to(panel.current, { ...(phone ? { yPercent: 100 } : { xPercent: 104 }), duration: dur(0.32), ease: "power3.in", onComplete: () => remove(l.id) });
    if (reduced()) remove(l.id);
  }, [l.closing, l.id]);
  return (
    <div className="layer" ref={wrap}>
      <div className="scrim" ref={scrim} onClick={close} />
      <div className="drawer" ref={panel} role="dialog" aria-modal="true" tabIndex={-1} aria-label={typeof l.title === "string" ? l.title : "Detail"}>
        <Grip panel={panel} onClose={close} />
        <div className="drawer__head" {...useSheetDrag(panel, close)}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>{l.title}</h2>
            {l.sub && <p>{l.sub}</p>}
          </div>
          <button type="button" className="ibtn ibtn--flat ibtn--sm" aria-label="Tutup" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        <div className="drawer__body">{l.render(close)}</div>
        {l.foot && <div className="drawer__foot">{l.foot(close)}</div>}
      </div>
    </div>
  );
}

function ModalView({ l }: { l: Layer }) {
  useData();
  const wrap = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => ((l.untrap = trapFocus(wrap.current!)), l.untrap), [l]);
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const close = () => closeLayer(l.id);
  useLayoutEffect(() => {
    const el = panel.current!;
    gsap.fromTo(scrim.current, { opacity: 0 }, { opacity: 1, duration: dur(0.3) });
    if (narrow()) gsap.fromTo(el, { yPercent: 100 }, { yPercent: 0, duration: dur(0.55), ease: "expo.out", clearProps: "transform" });
    else {
      const a = l.anchor?.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const ox = a && a.width ? a.left + a.width / 2 - r.left : r.width / 2;
      const oy = a && a.width ? a.top + a.height / 2 - r.top : r.height / 2;
      gsap.fromTo(el, { scale: 0.86, opacity: 0, transformOrigin: `${ox}px ${oy}px` }, { scale: 1, opacity: 1, duration: dur(0.5), ease: "back.out(1.5)", clearProps: "transform,opacity" });
    }
    focusFirst(el.querySelector(".modal__body") && el.querySelector("[data-autofocus]") ? el : (el.querySelector<HTMLElement>(".modal__body") ?? el));
  }, []);
  useLayoutEffect(() => {
    if (!l.closing) return;
    gsap.to(scrim.current, { opacity: 0, duration: dur(0.22) });
    gsap.to(
      panel.current,
      narrow()
        ? { yPercent: 100, duration: dur(0.3), ease: "power3.in", onComplete: () => remove(l.id) }
        : { scale: 0.94, opacity: 0, duration: dur(0.2), ease: "power2.in", onComplete: () => remove(l.id) },
    );
    if (reduced()) remove(l.id);
  }, [l.closing, l.id]);
  return (
    <div className="layer" ref={wrap}>
      <div className="scrim" ref={scrim} onClick={close} />
      <div className="modal-wrap">
        <div className={`modal${l.wide ? " modal--wide" : ""}`} ref={panel} role="dialog" aria-modal="true" aria-label={l.label ?? (typeof l.title === "string" ? l.title : "Dialog")}>
          <Grip panel={panel} onClose={close} />
          <div className="modal__head" {...useSheetDrag(panel, close)}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2>{l.title}</h2>
              {l.sub && <p>{l.sub}</p>}
            </div>
            <button type="button" className="ibtn ibtn--flat ibtn--sm" aria-label="Tutup" onClick={close} data-skipfocus>
              <Icon name="close" />
            </button>
          </div>
          <div className="modal__body">{l.render(close)}</div>
          {l.foot && <div className="modal__foot">{l.foot(close)}</div>}
        </div>
      </div>
    </div>
  );
}

function PopView({ l }: { l: Layer }) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null);
  const close = () => closeLayer(l.id);
  useLayoutEffect(() => {
    const a = l.anchor.getBoundingClientRect();
    const r = ref.current!.getBoundingClientRect();
    let left = l.align === "end" ? a.right - r.width : a.left;
    left = Math.max(10, Math.min(left, innerWidth - r.width - 10));
    let top = a.bottom + 8;
    let up = false;
    if (top + r.height > innerHeight - 10 && a.top - r.height - 8 > 10) {
      top = a.top - r.height - 8;
      up = true;
    }
    setPos({ left, top, origin: `${a.left + a.width / 2 - left}px ${up ? "100%" : "0%"}` });
  }, []);
  useLayoutEffect(() => {
    if (!pos) return;
    gsap.fromTo(ref.current, { scale: 0.92, opacity: 0, y: -6, transformOrigin: pos.origin }, { scale: 1, opacity: 1, y: 0, duration: dur(0.4), ease: "back.out(2)", clearProps: "transform,opacity" });
    focusFirst(ref.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos === null]);
  useLayoutEffect(() => {
    if (!l.closing) return;
    gsap.to(ref.current, { scale: 0.96, opacity: 0, duration: dur(0.15), ease: "power2.in", onComplete: () => remove(l.id) });
    if (reduced()) remove(l.id);
  }, [l.closing, l.id]);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !l.anchor?.contains(e.target as Node)) close();
    };
    const rs = () => close();
    document.addEventListener("pointerdown", down, true);
    window.addEventListener("resize", rs);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      window.removeEventListener("resize", rs);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      className={`pop ${l.className ?? ""}`}
      ref={ref}
      onBlur={(e) => {
        const n = e.relatedTarget as Node | null;
        if (n && !ref.current?.contains(n)) close();
      }}
      style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
      aria-label={l.label}
    >
      {l.render(close)}
    </div>
  );
}

/** Mount once: renders every open layer plus the toast stack. */
export function Layers() {
  const list = useStack();
  const ts = useSyncExternalStore(
    (f) => (tsubs.add(f), () => tsubs.delete(f)),
    () => toasts,
    () => toasts,
  );
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape" && stack.length) {
        e.preventDefault();
        closeLayer();
      }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []);
  return (
    <>
      {list.map((l) => (l.kind === "drawer" ? <DrawerView key={l.id} l={l} /> : l.kind === "modal" ? <ModalView key={l.id} l={l} /> : <PopView key={l.id} l={l} />))}
      <div className="toasts" aria-live="polite">
        {ts.map((t) => (
          <ToastView key={t.id} t={t} />
        ))}
      </div>
    </>
  );
}

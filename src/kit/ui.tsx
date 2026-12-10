"use client";

/* Shared building blocks (page head, segmented control, tabs, avatar, meters …). */

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { S, timerOf, todayMins } from "./data";
import { initials } from "./format";
import { Icon, type IconName } from "./icon";
import { openDrawer, type DrawerOpts } from "./layers";
import { bump, cancelWaits, countTo, dur, gsap, isPhone, lift, magnetic, movePill, reduced, revealTitle, whenSeen } from "./motion";
import { SUBS, getRoute, href, navigate, withSearch } from "./router";
import { now } from "./time";

/** Run a GSAP animation scoped to `ref` on mount; adds magnetic + lift hovers. */
export function usePlay(ref: React.RefObject<HTMLElement | null>, play: (root: HTMLElement) => void, deps: unknown[] = []) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const ctx = gsap.context(() => play(root), root);
    magnetic(root);
    lift(root);
    return () => ctx.kill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  const h = useRef<HTMLHeadingElement>(null);
  const head = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    revealTitle(h.current);
    const el = head.current;
    if (el && !reduced())
      gsap.fromTo(el.querySelectorAll(":scope > .phead__text > p, .phead__actions > *"), { opacity: 0 }, { opacity: 1, duration: dur(0.5), delay: dur(0.25), stagger: dur(0.05), ease: "power2.out", clearProps: "opacity" });
  }, [title]);
  return (
    <header className="phead" ref={head}>
      <div className="phead__text">
        <h1 key={title} ref={h} data-text={title}>
          {title}
        </h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="phead__actions">{children}</div>}
    </header>
  );
}

/** A number that counts up when its card is revealed, and tweens on change. */
export function CountUp({ value, format, className, duration = 1.2, delay = 0 }: { value: number; format: (n: number) => string; className?: string; duration?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);
  useLayoutEffect(() => {
    if (started.current) {
      countTo(ref.current, value, format, { duration, delay });
      return;
    }
    started.current = true;
    whenSeen(ref.current, () => countTo(ref.current, value, format, { duration, delay }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <span ref={ref} className={className}>
      {format(0)}
    </span>
  );
}

export type SegOption = { id: string; label?: ReactNode; icon?: IconName; title?: string };
export function Seg({ value, options, onChange, accent, label, className = "" }: { value: string; options: SegOption[]; onChange: (id: string) => void; accent?: boolean; label?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    movePill(thumb.current, ref.current?.querySelector('[aria-pressed="true"]'), { animate: !first.current, radius: 99 });
    first.current = false;
  }, [value]);
  useEffect(() => {
    const f = () => movePill(thumb.current, ref.current?.querySelector('[aria-pressed="true"]'), { animate: false, radius: 99 });
    const ro = new ResizeObserver(f);
    if (ref.current) ro.observe(ref.current);
    document.fonts?.ready.then(f);
    return () => ro.disconnect();
  }, []);
  return (
    <div className={`seg${accent ? " seg--accent" : ""} ${className}`} ref={ref} role="group" aria-label={label}>
      <span className="seg__thumb" ref={thumb} />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          title={o.title}
          onClick={(e) => {
            bump(e.currentTarget);
            onChange(o.id);
          }}
        >
          {o.icon && <Icon name={o.icon} size="sm" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ items, active }: { items: { id: string; label: string; href: string; count?: number }[]; active: string }) {
  const ref = useRef<HTMLElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const cur = ref.current?.querySelector('[aria-current="page"]');
    movePill(line.current, cur, { animate: !first.current, radius: 2, line: true });
    first.current = false;
    cur?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [active]);
  useEffect(() => {
    const f = () => movePill(line.current, ref.current?.querySelector('[aria-current="page"]'), { animate: false, radius: 2, line: true });
    const ro = new ResizeObserver(f);
    if (ref.current) {
      ro.observe(ref.current);
      [...ref.current.children].forEach((c) => ro.observe(c));
    }
    document.fonts?.ready.then(f);
    return () => ro.disconnect();
  }, []);
  return (
    <nav className="tabs" ref={ref} aria-label="Bagian">
      {items.map((t) => (
        <a key={t.id} href={t.href} aria-current={t.id === active ? "page" : undefined}>
          {t.label}
          {t.count !== undefined && <span className="badge">{t.count}</span>}
        </a>
      ))}
      <span className="tabs__line" ref={line} />
    </nav>
  );
}
export function SubTabs({ page, sub, counts = {} }: { page: string; sub: string; counts?: Record<string, number> }) {
  return <Tabs active={sub} items={(SUBS[page] ?? []).map((s) => ({ id: s.id, label: s.label, href: href(page, s.id), count: counts[s.id] || undefined }))} />;
}

const AV_BG = ["var(--h-peach)", "var(--h-sky)", "var(--h-sand)", "var(--h-teal)", "var(--h-clay)", "var(--h-slate)", "var(--h-moss)"];
export function Avatar({ name, photo, size, online }: { name: string; photo?: string; size?: "sm" | "lg" | "xl"; online?: boolean }) {
  const bg = AV_BG[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AV_BG.length];
  const px = size === "xl" ? 72 : size === "lg" ? 48 : size === "sm" ? 28 : 36;
  const [broken, setBroken] = useState<string | null>(null);
  const fallback = !photo || broken === photo;
  return (
    <span className={`av${size ? ` av--${size}` : ""}`} style={fallback ? { background: bg } : undefined} aria-hidden="true">
      {fallback ? (
        initials(name)
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" width={px * 2} height={px * 2} loading="lazy" decoding="async" onError={() => setBroken(photo ?? null)} />
      )}
      {online && <i className="av__dot" />}
    </span>
  );
}

export type Tone = "plain" | "good" | "warn" | "bad" | "info" | "accent";
export function Pill({ tone = "plain", dot = true, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return <span className={`pill pill--${tone}${dot ? "" : " pill--plain"}`}>{children}</span>;
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const knob = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    gsap.to(knob.current, { x: checked ? 18 : 0, duration: dur(0.45), ease: "back.out(2.2)" });
  }, [checked]);
  return (
    <button type="button" className="switch" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}>
      <i ref={knob} />
    </button>
  );
}

export function Empty({ icon = "search", title, body, children }: { icon?: IconName; title: ReactNode; body?: ReactNode; children?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty__icon">
        <Icon name={icon} size="lg" />
      </span>
      <b>{title}</b>
      {body && <p>{body}</p>}
      {children}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, id, inputRef }: { value: string; onChange: (v: string) => void; placeholder: string; id?: string; inputRef?: React.Ref<HTMLInputElement> }) {
  return (
    <label className="inwrap">
      <Icon name="search" />
      <input ref={inputRef} id={id} className="input" type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Opens a drawer while the URL carries an item id (`…/directory/p-ines`). */
export function useDrawerParam(id: string | undefined, base: string, build: (id: string) => DrawerOpts | null | undefined) {
  useEffect(() => {
    if (!id) return;
    const opts = build(id);
    if (!opts) {
      navigate(withSearch(base));
      return;
    }
    const close = openDrawer({
      ...opts,
      onClose: () => {
        opts.onClose?.();
        if (getRoute().params[0] === id) navigate(withSearch(base));
      },
    });
    return () => close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
}

export function Meter({ value, max, tone, label }: { value: number; max: number; tone?: "warn" | "bad" | "accent"; label?: string }) {
  const ref = useRef<HTMLElement>(null);
  const f = Math.max(0, Math.min(1, value / (max || 1)));
  useLayoutEffect(() => {
    const el = ref.current;
    whenSeen(el, () => gsap.to(el, { scaleX: f, duration: dur(1), ease: "expo.out", delay: dur(0.15) }));
  }, [f]);
  return (
    <span className={`meter${tone ? ` is-${tone}` : ""}`} role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)}>
      <i ref={ref} style={{ transform: "scaleX(0)" }} />
    </span>
  );
}

const SWAP = 0.18;
/** Cross-fades between sub views: old cards drop away, the new view slides in from the side it lives on. */
export function Swap({ k, order, children, className, onSwap }: { k: string; order: number; children: ReactNode; className?: string; onSwap?: () => void }) {
  const [shown, setShown] = useState({ k, node: children });
  const held = useRef(children);
  if (shown.k === k) held.current = children;
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef({ k, node: children, onSwap });
  latest.current = { k, node: children, onSwap };
  const lastOrder = useRef(order);
  const dir = useRef(1);
  const busy = useRef(false);
  useLayoutEffect(() => {
    if (shown.k === k) return;
    dir.current = order >= lastOrder.current ? 1 : -1;
    lastOrder.current = order;
    const el = ref.current;
    const finish = () => {
      busy.current = false;
      latest.current.onSwap?.();
      setShown({ k: latest.current.k, node: latest.current.node });
      held.current = latest.current.node;
    };
    if (!el || reduced()) {
      latest.current.onSwap?.();
      setShown({ k, node: children });
      return;
    }
    if (busy.current) return;
    busy.current = true;
    cancelWaits(el);
    el.style.minHeight = `${el.offsetHeight}px`;
    if (isPhone()) {
      gsap.to(el, { opacity: 0, duration: 0.14, ease: "power1.in", overwrite: true, onComplete: finish });
      return;
    }
    const vh = innerHeight;
    const cards = [...el.querySelectorAll(".card, .kpi, .table-wrap, .cov, .show, .plan, .acard")].filter((c) => {
      const r = c.getBoundingClientRect();
      return r.bottom > 0 && r.top < vh;
    });
    const spread = Math.min(0.06, 0.008 * Math.max(0, cards.length - 1));
    gsap.to(cards, { opacity: 0, y: 8, scale: 0.985, duration: SWAP - spread, ease: "power2.in", stagger: { amount: spread }, overwrite: true });
    gsap.to(el.querySelectorAll(".phead, .tabs, .toolbar, .chips"), { opacity: 0, y: -6, duration: SWAP * 0.8, ease: "power1.in" });
    gsap.to(el, { x: -dir.current * 16, duration: SWAP, ease: "power2.in", overwrite: true, onComplete: finish });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const el = ref.current;
    if (!el) return;
    const clear = () => void (el.style.minHeight = "");
    gsap.delayedCall(0.45, clear);
    if (reduced()) {
      clear();
      return;
    }
    if (isPhone()) gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.55, ease: "sine.out", overwrite: true, clearProps: "opacity" });
    else gsap.fromTo(el, { x: dir.current * 26 }, { x: 0, duration: 0.7, ease: "expo.out", overwrite: true, clearProps: "transform" });
  }, [shown.k]);
  return (
    <div ref={ref} className={className}>
      <Fragment key={shown.k}>{shown.k === k ? children : held.current}</Fragment>
    </div>
  );
}
function TabInner({ play, children }: { play: (root: HTMLElement) => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, play, []);
  return (
    <div ref={ref} className="tabview__in">
      {children}
    </div>
  );
}
/** Body of a page with sub tabs; `play` runs the entrance for each sub view. */
export function TabView({ page, sub, play, children }: { page: string; sub: string; play: (root: HTMLElement) => void; children: ReactNode }) {
  return (
    <Swap k={sub} order={Math.max(0, (SUBS[page] ?? []).findIndex((s) => s.id === sub))} className="tabview">
      <TabInner play={play}>{children}</TabInner>
    </Swap>
  );
}

/** Re-render every `ms` (driven by the GSAP ticker). */
export function useNow(ms = 1e3) {
  const [t, setT] = useState(() => now());
  useEffect(() => {
    let last = 0;
    const tick = () => {
      const p = performance.now();
      if (p - last >= ms) {
        last = p;
        setT(now());
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [ms]);
  return t;
}
/** Today's minutes for a person, live while their timer runs. */
export function LiveMins({ id, format }: { id: string; format: (mins: number) => ReactNode }) {
  useNow(timerOf(id) ? 1e3 : 6e4);
  return <>{format(todayMins(id))}</>;
}

/* ---------------- Form helpers ---------------- */

export function Field({ id, label, error, hint, children, span }: { id: string; label: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; span?: boolean }) {
  return (
    <label className={`field${span ? " span2" : ""}`} htmlFor={id}>
      <span>{label}</span>
      {children}
      {error ? (
        <small className="bad" id={`${id}-err`} role="alert">
          {error}
        </small>
      ) : hint ? (
        <small>{hint}</small>
      ) : null}
    </label>
  );
}
export type Errors = Record<string, string | undefined>;
/** id + aria wiring for a validated input. */
export const invalid = (errs: Errors, id: string) => ({ id, "aria-invalid": !!errs[id], "aria-describedby": errs[id] ? `${id}-err` : undefined });
export { S };

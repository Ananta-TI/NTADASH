"use client";

/* Charts: mini bars, smooth area lines, horizontal bars, stacked columns and a donut ring. */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { countTo, dur, gsap, nextFrame, whenSeen } from "./motion";

/** "Nice" axis: max and step for about `n` ticks. */
export function niceScale(v: number, n = 5) {
  if (v <= 0) return { max: n, step: 1 };
  const raw = v / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  return { max: step * n, step };
}

export function MiniBars({ values, label }: { values: number[]; label: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const max = Math.max(1, ...values);
  useLayoutEffect(() => {
    const bars = ref.current?.querySelectorAll("i");
    if (!bars?.length) return;
    whenSeen(ref.current, () =>
      bars.forEach((b, i) => {
        const to = Math.max(0.08, values[i] / max);
        gsap.fromTo(b, { scaleY: Number(gsap.getProperty(b, "scaleY")) || 0 }, { scaleY: to, duration: dur(0.9), delay: dur(0.35 + i * 0.05), ease: "expo.out" });
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.join(",")]);
  return (
    <span className="minibars" ref={ref} role="img" aria-label={label}>
      {values.map((_, i) => (
        <i key={i} className={i === values.length - 1 ? "is-hi" : ""} style={{ transform: "scaleY(0)" }} />
      ))}
    </span>
  );
}

export type Line = { name: string; values: number[]; color: string; dash?: boolean };
const W = 600;
const H = 220;
export function AreaChart({ lines, labels, format, axis, height = 240 }: { lines: Line[]; labels: string[]; format: (n: number) => string; axis: (n: number) => string; height?: number }) {
  const top = Math.max(1, ...lines.flatMap((l) => l.values)) * 1.08;
  const a4 = niceScale(top, 4);
  const a5 = niceScale(top, 5);
  const sc = a5.max < a4.max ? a5 : a4;
  const lineEls = useRef<(SVGPathElement | null)[]>([]);
  const fillEls = useRef<(SVGPathElement | null)[]>([]);
  const prev = useRef<number[][]>([]);
  const first = useRef(true);
  const [hover, setHover] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const path = (vals: number[]) => {
    const pts = vals.map((v, i) => [vals.length < 2 ? W / 2 : (i / (vals.length - 1)) * W, H - (v / sc.max) * H]);
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] ?? p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(H, p1[1] + (p2[1] - p0[1]) / 6)];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(H, p2[1] - (p3[1] - p1[1]) / 6)];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return { d, a: `${d} L${W},${H} L0,${H} Z` };
  };
  useLayoutEffect(() => {
    const old = prev.current;
    const same = old.length === lines.length && old.every((o, i) => o.length === lines[i].values.length);
    const st = { k: 0 };
    const draw = () =>
      lines.forEach((l, i) => {
        const p = path(l.values.map((v, j) => (same ? old[i][j] + (v - old[i][j]) * st.k : v)));
        lineEls.current[i]?.setAttribute("d", p.d);
        fillEls.current[i]?.setAttribute("d", p.a);
      });
    if (first.current || !same) {
      st.k = 1;
      draw();
      lineEls.current.forEach((el, i) => {
        if (!el) return;
        const fill = fillEls.current[i];
        gsap.set(el, { clipPath: "inset(-10% 100% -10% 0)" });
        if (fill) gsap.set(fill, { opacity: 0 });
        whenSeen(el, () => {
          gsap.fromTo(el, { clipPath: "inset(-10% 100% -10% 0)" }, { clipPath: "inset(-10% 0% -10% 0)", duration: dur(1.3), delay: dur(0.2 + i * 0.15), ease: "power2.inOut", clearProps: "clipPath" });
          if (fill) gsap.fromTo(fill, { opacity: 0 }, { opacity: 1, duration: dur(0.9), delay: dur(0.7 + i * 0.15), ease: "power2.out" });
        });
      });
    } else {
      draw();
      gsap.to(st, { k: 1, duration: dur(0.8), ease: "power3.inOut", onUpdate: () => nextFrame(draw), onComplete: draw });
    }
    prev.current = lines.map((l) => [...l.values]);
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines.map((l) => l.values.map((v) => Math.round(v)).join(",")).join("|") + sc.max]);
  const n = labels.length;
  const move = (e: React.PointerEvent) => {
    const r = plot.current!.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  const every = Math.max(1, Math.ceil(n / 8));
  const ticks = Array.from({ length: Math.round(sc.max / sc.step) + 1 }, (_, i) => sc.max - i * sc.step);
  const x = (i: number) => `${(i / Math.max(1, n - 1)) * 100}%`;
  return (
    <div className="area" style={{ height }}>
      <div className="area__grid" aria-hidden="true">
        {ticks.map((t) => (
          <div key={t}>
            <span>{axis(t)}</span>
          </div>
        ))}
      </div>
      <div className="area__plot" ref={plot} onPointerMove={move} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          {lines.map((l, i) => (
            <path key={`a${l.name}`} ref={(el) => void (fillEls.current[i] = el)} className="area__fill" style={{ fill: l.color, fillOpacity: i === lines.length - 1 ? undefined : 0 }} />
          ))}
          {lines.map((l, i) => (
            <path key={`l${l.name}`} ref={(el) => void (lineEls.current[i] = el)} className={`area__line${l.dash ? " is-dash" : ""}`} style={{ stroke: l.color }} />
          ))}
        </svg>
        {hover !== null && (
          <>
            <span className="area__x" style={{ left: x(hover) }} />
            {lines.map((l) => (
              <i key={l.name} className="area__dot" style={{ left: x(hover), top: `${100 - ((l.values[hover] ?? 0) / sc.max) * 100}%`, borderColor: l.color }} />
            ))}
            <div className={`area__tip${hover > n * 0.66 ? " is-left" : ""}`} style={{ left: x(hover) }}>
              <small>{labels[hover]}</small>
              {lines.map((l) => (
                <span key={l.name}>
                  <i style={{ background: l.color }} />
                  {l.name}
                  <b>{format(l.values[hover] ?? 0)}</b>
                </span>
              ))}
            </div>
          </>
        )}
        <div className="area__labels" aria-hidden="true">
          {labels.map(
            (lb, i) =>
              ((i % every === 0 && n - 1 - i >= every * 0.7) || i === n - 1) && (
                <span key={i} style={{ left: x(i) }}>
                  {lb}
                </span>
              ),
          )}
        </div>
      </div>
      <table className="sr">
        <caption>Nilai per periode</caption>
        <tbody>
          {labels.map((lb, i) => (
            <tr key={i}>
              <th>{lb}</th>
              {lines.map((l) => (
                <td key={l.name}>
                  {l.name}: {format(l.values[i] ?? 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type HBar = { id: string; label: ReactNode; sub?: ReactNode; v: number; hue?: string };
export function HBars({ rows, format }: { rows: HBar[]; format: (n: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...rows.map((r) => r.v));
  useLayoutEffect(() => {
    whenSeen(ref.current, () =>
      ref.current?.querySelectorAll(".hbars__fill").forEach((el, i) => {
        const to = (rows[i]?.v ?? 0) / max;
        gsap.fromTo(el, { scaleX: Number(gsap.getProperty(el, "scaleX")) || 0 }, { scaleX: to, duration: dur(0.9), delay: dur(0.2 + i * 0.06), ease: "expo.out" });
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows.map((r) => `${r.id}:${Math.round(r.v)}`).join("|")]);
  return (
    <div className="hbars" ref={ref}>
      {rows.map((r) => (
        <div key={r.id} className="hbars__row">
          <span className="hbars__label">
            {r.label}
            {r.sub && <small>{r.sub}</small>}
          </span>
          <span className="hbars__track">
            <i className="hbars__fill" style={{ transform: "scaleX(0)", background: `var(--h-${r.hue ?? "sky"}-d)` }} />
          </span>
          <b className="hbars__v">{format(r.v)}</b>
        </div>
      ))}
    </div>
  );
}

const roundTop = (x: number, y: number, w: number, h: number, r: number) => {
  const k = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`;
};
export type Col = { key: string; label: string; tip: string; a: number; b: number; muted?: boolean };
/** Stacked columns (productive + idle) with hover tooltip and keyboard stepping. */
export function StackBars({
  data,
  height = 230,
  fill = false,
  axis,
  format,
  names = ["Produktif", "Idle"],
  every = 1,
  hi,
}: {
  data: Col[];
  height?: number;
  fill?: boolean;
  axis: (n: number) => string;
  format: (n: number) => string;
  names?: [string, string];
  every?: number;
  hi?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(0);
  const [h0, setH0] = useState(height);
  const h = fill ? Math.max(200, h0) : height;
  const [hot, setHot] = useState<number | null>(null);
  const sc = niceScale(Math.max(1, ...data.map((d) => d.a + d.b)), 4);
  const prev = useRef<{ key: string; a: number[]; b: number[] }>({ key: "", a: [], b: [] });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setW(Math.round(el.clientWidth));
      if (fill) setH0(Math.round(el.clientHeight));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fill]);
  const n = data.length;
  const plotW = Math.max(0, w - 34);
  const plotH = h - 26 - 8;
  const slot = n ? plotW / n : 0;
  const bw = Math.max(3, Math.min(26, slot * (n > 40 ? 0.62 : 0.56)));
  const X = (i: number) => 34 + slot * i + (slot - bw) / 2;
  const Y = (v: number) => 8 + plotH - (v / sc.max) * plotH;
  const key = `${n}|${data.map((d) => d.key).join(",")}`;
  useLayoutEffect(() => {
    const root = svg.current;
    if (!root || !w) return;
    const cols = [...root.querySelectorAll(".sb__col")];
    const same = prev.current.key === key;
    const fromA = same ? prev.current.a : data.map(() => 0);
    const fromB = same ? prev.current.b : data.map(() => 0);
    const st = { p: 0 };
    const draw = () => {
      const now = { a: [] as number[], b: [] as number[] };
      cols.forEach((col, i) => {
        const d = data[i];
        const lag = same ? 0 : Math.min(0.5, (0.5 / Math.max(1, n)) * i);
        const t = 1 - (1 - Math.max(0, Math.min(1, (st.p - lag) / (1 - lag)))) ** 3;
        const a = fromA[i] + (d.a - fromA[i]) * t;
        const b = fromB[i] + (d.b - fromB[i]) * t;
        now.a.push(a);
        now.b.push(b);
        const [pa, pb] = col.children;
        const ya = Y(a);
        const yb = Y(a + b);
        const y0 = Y(0);
        const x = X(i);
        const r = Math.min(4, bw / 2);
        pb.setAttribute("d", b > 0.01 ? roundTop(x, yb, bw, Math.max(0, ya - yb), r) : "");
        pa.setAttribute("d", a > 0.01 ? (b > 0.01 ? `M${x},${ya}h${bw}v${Math.max(0, y0 - ya)}h${-bw}Z` : roundTop(x, ya, bw, Math.max(0, y0 - ya), r)) : "");
      });
      prev.current = { key, ...now };
    };
    draw();
    const go = () => gsap.to(st, { p: 1, duration: dur(same ? 0.8 : 1.25), ease: same ? "power3.inOut" : "none", onUpdate: () => nextFrame(draw), onComplete: draw });
    if (same) go();
    else whenSeen(root, go);
    return () => void gsap.killTweensOf(st);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, data.map((d) => `${d.a.toFixed(1)}:${d.b.toFixed(1)}`).join("|"), w, h, sc.max]);
  const pick = (px: number) => {
    if (!slot) return;
    const i = Math.floor((px - 34) / slot);
    setHot(i >= 0 && i < n ? i : null);
  };
  const ticks = Array.from({ length: Math.round(sc.max / sc.step) + 1 }, (_, i) => i * sc.step);
  const cur = hot === null ? undefined : data[hot];
  return (
    <div
      className={`sb${fill ? " is-fill" : ""}`}
      ref={box}
      style={fill ? undefined : { height: h }}
      tabIndex={0}
      role="img"
      aria-label={`jam ${names[0]} dan ${names[1]}, ${n} kolom`}
      onPointerMove={(e) => pick(e.clientX - e.currentTarget.getBoundingClientRect().left)}
      onPointerLeave={() => setHot(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const r = e.key === "ArrowRight";
          setHot((t) => Math.max(0, Math.min(n - 1, (t ?? (r ? -1 : n)) + (r ? 1 : -1))));
        }
      }}
      onBlur={() => setHot(null)}
    >
      {w > 0 && (
        <svg ref={svg} width={w} height={h} aria-hidden="true">
          {ticks.map((t) => (
            <g key={t} className="sb__tick">
              <line x1={34} x2={w} y1={Y(t)} y2={Y(t)} />
              <text x={0} y={Y(t) + 4}>
                {axis(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const step = Math.max(every, Math.ceil(n / Math.max(2, Math.floor(plotW / 58))));
            return i === n - 1 || (i % step === 0 && n - 1 - i >= step * 0.75) ? (
              <text key={d.key} className="sb__x" x={X(i) + bw / 2} y={h - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>
                {d.label}
              </text>
            ) : null;
          })}
          {cur && hot !== null && <line className="sb__cross" x1={X(hot) + bw / 2} x2={X(hot) + bw / 2} y1={8} y2={Y(cur.a + cur.b)} />}
          {data.map((d, i) => (
            <g key={d.key} className={`sb__col${hot === i || hi === i ? " is-hot" : ""}${d.muted ? " is-muted" : ""}`}>
              <path className="sb__a" />
              <path className="sb__b" />
            </g>
          ))}
          {cur && hot !== null && <circle className="sb__ring" cx={X(hot) + bw / 2} cy={Y(cur.a + cur.b)} r={5} />}
        </svg>
      )}
      {cur && hot !== null && (
        <div className={`sb__tip${X(hot) > w - 150 ? " is-left" : X(hot) < 120 ? " is-right" : ""}`} style={{ left: X(hot) + bw / 2, top: Math.max(0, Y(cur.a + cur.b) - 12) }}>
          <b>{cur.tip}</b>
          <span>
            <i className="sb__k sb__k--a" />
            {names[0]}
            <em>{format(cur.a)}</em>
          </span>
          {cur.b > 0 && (
            <span>
              <i className="sb__k sb__k--b" />
              {names[1]}
              <em>{format(cur.b)}</em>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export type RingPart = { id: string; v: number; tone: string };
export function Ring({ parts, size = 150, label }: { parts: RingPart[]; size?: number; label: string }) {
  const g = useRef<SVGGElement>(null);
  const num = useRef<HTMLElement>(null);
  const total = parts.reduce((s, p) => s + p.v, 0) || 1;
  const segs = useMemo(() => {
    let acc = 0;
    return parts.map((p) => {
      const f = (p.v / total) * 100;
      const start = acc;
      acc += f;
      return { ...p, f, start };
    });
  }, [parts, total]);
  const sig = segs.map((s) => s.f.toFixed(1)).join("|");
  const prev = useRef<number[]>([]);
  useLayoutEffect(() => {
    const el = g.current;
    if (!el) return;
    const circles = [...el.querySelectorAll("circle")];
    const from = prev.current.length === segs.length ? prev.current : segs.map(() => 0);
    const st = { p: 0 };
    const draw = () => {
      let off = 0;
      const now: number[] = [];
      circles.forEach((c, i) => {
        const f = from[i] + (segs[i].f - from[i]) * st.p;
        now.push(f);
        c.style.strokeDasharray = `${Math.max(0, f - 1.4)} 100`;
        c.style.strokeDashoffset = `${-off}`;
        off += f;
      });
      prev.current = now;
    };
    draw();
    whenSeen(el, () => {
      gsap.to(st, { p: 1, duration: dur(1.3), ease: "power3.inOut", delay: dur(0.15), onUpdate: () => nextFrame(draw), onComplete: draw });
      countTo(num.current, segs[0].f, (v) => `${Math.round(v)}%`, { duration: dur(1.3), delay: dur(0.15) });
    });
    return () => void gsap.killTweensOf(st);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(segs[0]?.f ?? 0)}% ${label}`}>
      <svg viewBox="0 0 140 140" aria-hidden="true">
        <circle cx="70" cy="70" r={52} className="ring__track" strokeWidth={15} />
        <g ref={g} transform="rotate(-90 70 70)">
          {segs.map((s) => (
            <circle key={s.id} cx="70" cy="70" r={52} pathLength={100} strokeWidth={15} className={`ring__seg ring__seg--${s.tone}`} style={{ strokeDasharray: "0 100" }} />
          ))}
        </g>
      </svg>
      <div className="ring__center">
        <b ref={num}>0%</b>
        <small>{label}</small>
      </div>
    </div>
  );
}

"use client";

/* App shell: sidebar, top bar, phone bars, search (⌘K), notifications, sign-in and the page outlet. */

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { getAppearance, loadAppearance, applyVars, resolveMode, setTheme, isDark, setAppearance } from "./appearance";
import { commit, LOGIN, openTasks, pendingLeave, person, project, range, RANGES, S, setView, STUDIO, TEAMS, unreadCount, useData, waitingSheets, readAllNotices } from "./data";
import { ADD_NEW, EMAIL } from "./forms";
import { ago, fmtDate, fmtDayLong } from "./format";
import { Icon, Logo, type IconName } from "./icon";
import { closeAll, closePops, hasLayer, Layers, openDrawer, openMenu, openModal, openPop, toast } from "./layers";
import { bump, dur, fadeIn, gsap, isPhone, reduced, shake, shellReady, movePill } from "./motion";
import { SUBS, PAGES, href, navigate, useRoute } from "./router";
import { DEMO_NOW } from "./time";
import { Avatar, Swap, Switch } from "./ui";
import { PAGE_VIEWS } from "@/views";

/* ---------------- Nav ---------------- */

const NAV: { id: string; label: string; icon: IconName; count?: () => number }[] = [
  { id: "dashboard", label: "Dasbor", icon: "homeSq" },
  { id: "time", label: "Pelacakan Waktu", icon: "clock", count: () => waitingSheets().length },
  { id: "attendance", label: "Kehadiran", icon: "calendar" },
  { id: "employees", label: "Karyawan", icon: "users" },
  { id: "projects", label: "Proyek", icon: "folder" },
  { id: "tasks", label: "Tugas", icon: "clipCheck" },
  { id: "office", label: "Manajemen Kantor", icon: "building" },
  { id: "leave", label: "Cuti & Hari Libur", icon: "umbrella", count: () => pendingLeave().length },
  { id: "reports", label: "Laporan", icon: "chartSq" },
  { id: "settings", label: "Pengaturan", icon: "gear" },
];
const LABEL: Record<string, string> = Object.fromEntries(NAV.map((n) => [n.id, n.label]));
const viewOrder = (page: string, sub: string) => PAGES.indexOf(page) * 10 + Math.max(0, (SUBS[page] ?? []).findIndex((s) => s.id === sub));

/* ---------------- Finder (search) ---------------- */

let finderOpen = false;
let finderQuery = "";
const fsubs = new Set<() => void>();
const setFinder = (v: boolean) => {
  finderOpen = v;
  fsubs.forEach((f) => f());
};
export const openFinder = (q = "") => {
  finderQuery = q;
  setFinder(true);
};
type Hit = { id: string; group: string; title: string; sub: string; lead: ReactNode; run: () => void };
function search(q0: string): Hit[] {
  const q = q0.trim().toLowerCase();
  const ico = (n: IconName) => (
    <span className="finder__ico">
      <Icon name={n} />
    </span>
  );
  const out: Hit[] = [];
  const has = (...xs: string[]) => !q || xs.some((x) => x.toLowerCase().includes(q));
  if (q) {
    S.people
      .filter((p) => has(p.name, p.role, p.team))
      .slice(0, 5)
      .forEach((p) => out.push({ id: `p${p.id}`, group: "Karyawan", title: p.name, sub: `${p.role} · ${p.team}`, lead: <Avatar name={p.name} photo={p.photo} />, run: () => navigate(`employees/directory/${p.id}`) }));
    S.projects
      .filter((p) => has(p.name, S.clients.find((c) => c.id === p.client)?.name ?? ""))
      .slice(0, 4)
      .forEach((p) => out.push({ id: `j${p.id}`, group: "Proyek", title: p.name, sub: `${S.clients.find((c) => c.id === p.client)?.name ?? ""} · ${p.status}`, lead: ico("folder"), run: () => navigate(`projects/all/${p.id}`) }));
    S.tasks
      .filter((t) => has(t.title))
      .slice(0, 4)
      .forEach((t) =>
        out.push({
          id: `k${t.id}`,
          group: "Tugas",
          title: t.title,
          sub: `${t.status === "done" ? "Selesai" : `Tenggat ${fmtDate(t.due)}`} · ${person(t.assignee)?.name ?? ""}`,
          lead: ico("clipCheck"),
          run: () => navigate(`tasks/list?q=${encodeURIComponent(t.title)}`),
        }),
      );
    S.clients
      .filter((c) => has(c.name, c.contact))
      .slice(0, 3)
      .forEach((c) => out.push({ id: `c${c.id}`, group: "Klien", title: c.name, sub: `${c.contact} · ${c.city}`, lead: ico("building"), run: () => navigate("projects/clients") }));
  } else {
    const sheets = waitingSheets().length;
    const leave = pendingLeave().length;
    if (sheets) out.push({ id: "sheets", group: "Menunggu Anda", title: `${sheets} timesheet perlu disetujui`, sub: "Pelacakan Waktu › Persetujuan", lead: ico("clipCheck"), run: () => navigate("time/approvals") });
    if (leave) out.push({ id: "leave", group: "Menunggu Anda", title: `${leave} pengajuan cuti`, sub: "Cuti & Hari Libur › Pengajuan", lead: ico("umbrella"), run: () => navigate("leave/requests") });
    openTasks()
      .filter((t) => t.assignee === S.me || t.priority === "High")
      .slice(0, 3)
      .forEach((t) => out.push({ id: `k${t.id}`, group: "Segera jatuh tempo", title: t.title, sub: `Tenggat ${fmtDate(t.due)} · ${project(t.project)?.name ?? ""}`, lead: ico("clipCheck"), run: () => navigate("tasks/list") }));
  }
  NAV.forEach(({ id, label, icon }) => {
    if (has(label)) out.push({ id: `g${id}`, group: "Buka halaman", title: label, sub: SUBS[id]?.map((s) => s.label).join(" · ") ?? "Halaman", lead: ico(icon), run: () => navigate(id) });
    SUBS[id]?.forEach((s) => {
      if (q && has(s.label)) out.push({ id: `g${id}${s.id}`, group: "Buka halaman", title: `${label} › ${s.label}`, sub: "Halaman", lead: ico(icon), run: () => navigate(`${id}/${s.id}`) });
    });
  });
  ADD_NEW.forEach(([icon, label, run]) => {
    if (has(label)) out.push({ id: `n${label}`, group: "Aksi", title: label, sub: "Aksi", lead: ico(icon), run });
  });
  return out;
}
function FinderHost() {
  const open = useSyncExternalStore(
    (f) => (fsubs.add(f), () => fsubs.delete(f)),
    () => finderOpen,
    () => false,
  );
  return open ? <Finder /> : null;
}
function Finder() {
  const [q, setQ] = useState(finderQuery);
  const [sel, setSel] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const back = useRef(document.activeElement as HTMLElement | null);
  const hits = useMemo(() => search(q), [q]);
  const close = () => {
    gsap.to(box.current, { y: -10, scale: 0.97, opacity: 0, duration: dur(0.18), ease: "power2.in", onComplete: () => (setFinder(false), back.current?.focus?.({ preventScroll: true })) });
    gsap.to(scrim.current, { opacity: 0, duration: dur(0.18) });
  };
  useLayoutEffect(() => {
    gsap.fromTo(scrim.current, { opacity: 0 }, { opacity: 1, duration: dur(0.25) });
    gsap.fromTo(box.current, { y: -18, scale: 0.97, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: dur(0.45), ease: "back.out(1.6)", clearProps: "transform,opacity" });
    box.current?.querySelector("input")?.focus();
  }, []);
  useEffect(() => {
    const f = () => setFinder(false);
    addEventListener("popstate", f);
    return () => removeEventListener("popstate", f);
  }, []);
  useLayoutEffect(() => {
    setSel(0);
    fadeIn([...(list.current?.querySelectorAll(".finder__item") ?? [])].slice(0, 8), { stagger: 0.02, delay: 0 });
  }, [q]);
  useLayoutEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [sel]);
  const run = (h?: Hit) => {
    if (!h) return;
    close();
    h.run();
  };
  let group = "";
  return (
    <div className="layer">
      <div className="scrim" ref={scrim} onClick={close} style={{ zIndex: 74 }} />
      <div
        className="finder"
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Cari"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setSel((i) => Math.min(hits.length - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSel((i) => Math.max(0, i - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            run(hits[sel]);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            close();
          }
        }}
      >
        <div className="finder__in">
          <Icon name="search" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari orang, proyek, tugas, halaman…"
            aria-label="Cari"
            role="combobox"
            aria-expanded="true"
            aria-controls="finder-list"
            aria-activedescendant={hits[sel] ? `fh-${hits[sel].id}` : undefined}
          />
          <span className="kbd">esc</span>
        </div>
        <div className="finder__list" id="finder-list" role="listbox" ref={list}>
          {!hits.length && (
            <div className="empty">
              <span className="empty__icon">
                <Icon name="search" size="lg" />
              </span>
              <b>Tidak ditemukan untuk “{q}”</b>
              <p>Coba cari orang seperti Anisa, proyek seperti LancangPay, atau halaman seperti Laporan.</p>
            </div>
          )}
          {hits.map((h, i) => {
            const head = h.group === group ? null : (group = h.group);
            return (
              <div key={h.id}>
                {head && <div className="finder__group">{head}</div>}
                <div id={`fh-${h.id}`} role="option" aria-selected={i === sel} className="finder__item" onPointerMove={() => setSel(i)} onClick={() => run(h)}>
                  {h.lead}
                  <span className="cell__text">
                    <b>{h.title}</b>
                    <small>{h.sub}</small>
                  </span>
                  <Icon name="arrowR" />
                </div>
              </div>
            );
          })}
        </div>
        <div className="finder__foot">
          <span>
            <span className="kbd">↑↓</span> move
          </span>
          <span>
            <span className="kbd">↵</span> open
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Theme switch ---------------- */

function useDark() {
  const [d, setD] = useState(isDark);
  useEffect(() => {
    const mo = new MutationObserver(() => setD(isDark()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return d;
}
function ThemeSwitch() {
  const ref = useRef<HTMLButtonElement>(null);
  const dark = useDark();
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const [sun, moon] = el.querySelectorAll("svg");
    const d = first.current || reduced() ? 0 : 0.9;
    first.current = false;
    gsap.to(sun, { rotation: dark ? 90 : 0, scale: dark ? 0.4 : 1, opacity: dark ? 0 : 1, duration: d, ease: "expo.out" });
    gsap.to(moon, { rotation: dark ? 0 : -90, scale: dark ? 1 : 0.4, opacity: dark ? 1 : 0, duration: d, ease: "expo.out" });
  }, [dark]);
  return (
    <button type="button" ref={ref} className="tbtn themesw" role="switch" aria-checked={dark} aria-label="Mode gelap" data-tip={dark ? "Mode terang" : "Mode gelap"} onClick={(e) => setTheme(dark ? "light" : "dark", e.currentTarget)}>
      <Icon name="sun" />
      <Icon name="moon" />
    </button>
  );
}

/* ---------------- Sidebar ---------------- */

const SIDE_KEY = "ntadash:side";
const loadMini = () => {
  try {
    return localStorage.getItem(SIDE_KEY) === "mini";
  } catch {
    return false;
  }
};
function Sidebar({ page, sub, mini, onFold }: { page: string; sub: string; mini: boolean; onFold: () => void }) {
  useData();
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState<string | null>(SUBS[page] ? page : null);
  const lastPage = useRef(page);
  if (lastPage.current !== page) {
    lastPage.current = page;
    if (SUBS[page] && open !== page) setOpen(page);
  }
  const tops = useRef<Map<string, number> | null>(null);
  const lastOpen = useRef(open);
  if (lastOpen.current !== open && nav.current) {
    tops.current = new Map([...nav.current.querySelectorAll<HTMLElement>(".side__group")].map((g) => [g.dataset.id!, g.offsetTop]));
    lastOpen.current = open;
  }
  const pageRef = useRef(page);
  pageRef.current = page;
  const target = () => nav.current?.querySelector(`.side__item[data-id="${pageRef.current}"]`);
  const place = (animate: boolean) => movePill(pill.current, target(), { animate, radius: 10 });
  const first = useRef(true);
  useLayoutEffect(() => {
    const before = tops.current;
    tops.current = null;
    if (before && !reduced() && nav.current) {
      nav.current.querySelectorAll<HTMLElement>(".side__group").forEach((g) => {
        const dy = (before.get(g.dataset.id!) ?? g.offsetTop) - g.offsetTop;
        if (Math.abs(dy) > 0.5) gsap.fromTo(g, { y: dy }, { y: 0, duration: 0.55, ease: "expo.out", clearProps: "transform" });
      });
      const subs = nav.current.querySelector(`.side__group[data-id="${open}"] .side__subs`);
      if (subs) gsap.fromTo(subs.children, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.45, ease: "power3.out", stagger: 0.04, delay: 0.08, clearProps: "transform,opacity" });
    }
    place(!first.current);
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, open, mini]);
  useEffect(() => {
    const f = () => place(false);
    const ro = new ResizeObserver(f);
    if (nav.current) ro.observe(nav.current);
    document.fonts?.ready.then(f);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const me = person(S.me)!;
  return (
    <aside className={`side${mini ? " is-mini" : ""}`} aria-label="Utama">
      <div className="side__body">
        <div className="side__brand">
          <a href={href("dashboard")} aria-label="NTADASH — Dasbor" style={{ display: "contents" }}>
            <Logo />
            <b>NTADASH</b>
          </a>
          <button
            type="button"
            className="side__fold"
            aria-label={mini ? "Buka sidebar" : "Ciutkan sidebar"}
            aria-pressed={mini}
            data-tip={mini ? "Buka sidebar  [" : "Ciutkan sidebar  ["}
            onClick={(e) => {
              bump(e.currentTarget);
              onFold();
            }}
          >
            <Icon name={mini ? "chevR" : "chevL"} />
          </button>
        </div>
        <nav className="side__nav" ref={nav} aria-label="Halaman">
          <span className="side__pill" ref={pill} />
          {NAV.map((n) => {
            const subs = SUBS[n.id];
            const isOpen = !!subs && open === n.id && !mini;
            const c = n.count?.() ?? 0;
            return (
              <div key={n.id} className={`side__group${subs ? " has-subs" : ""}${isOpen ? " is-open" : ""}`} data-id={n.id}>
                <a
                  className="side__item"
                  data-id={n.id}
                  href={href(n.id)}
                  aria-current={n.id === page ? "page" : undefined}
                  data-tip={mini ? n.label : undefined}
                  aria-label={mini ? `${n.label}${c ? `, ${c} menunggu` : ""}` : undefined}
                  onClick={(e) => {
                    bump(e.currentTarget);
                    if (subs && n.id !== page) setOpen(n.id);
                  }}
                >
                  <Icon name={n.icon} />
                  <span className="side__label">{n.label}</span>
                  {c > 0 && (
                    <span className="side__count" aria-label={`${c} menunggu`}>
                      {c}
                    </span>
                  )}
                  {c > 0 && <i className="side__dot" aria-hidden="true" />}
                </a>
                {subs && !mini && (
                  <button
                    type="button"
                    className="side__chev"
                    aria-expanded={isOpen}
                    aria-label={`${isOpen ? "Sembunyikan" : "Tampilkan"} halaman ${n.label}`}
                    onClick={(e) => {
                      bump(e.currentTarget);
                      setOpen(isOpen ? null : n.id);
                    }}
                  >
                    <Icon name="down" />
                  </button>
                )}
                {isOpen && (
                  <div className="side__subs">
                    {subs.map((s) => (
                      <a key={s.id} className="side__sub" href={href(n.id, s.id)} aria-current={n.id === page && s.id === sub ? "page" : undefined}>
                        {s.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <div className="side__foot">
          <button type="button" className="side__me" onClick={(e) => accountMenu(e.currentTarget)} aria-haspopup="menu" aria-label={`${me.name} — account`} data-tip={mini ? me.name : undefined}>
            <Avatar name={me.name} photo={me.photo} />
            <span className="cell__text">
              <b>{me.name}</b>
              <small>Admin · Manajer</small>
            </span>
            <Icon name="dotsV" />
          </button>
        </div>
      </div>
    </aside>
  );
}

/* ---------------- Menus ---------------- */

function rangeMenu(el: HTMLElement) {
  openMenu(
    el,
    [
      { head: "Rentang tanggal" },
      ...RANGES.map((r) => ({
        label: `${r.label}${S.view.range === r.id ? "  ✓" : ""}`,
        icon: "calendar" as IconName,
        run: () => {
          setView({ range: r.id });
          toast(`Menampilkan ${r.label.toLowerCase()} · ${range(r.id).label}`);
        },
      })),
    ],
    { label: "Rentang tanggal", align: "end" },
  );
}
function teamMenu(el: HTMLElement) {
  const t = S.view.team;
  openMenu(
    el,
    [
      { head: "Tampilkan tim" },
      { label: `Semua tim${t === "all" ? "  ✓" : ""}`, icon: "users", run: () => setView({ team: "all" }) },
      ...TEAMS.map((x) => ({ label: `${x}${t === x ? "  ✓" : ""}`, icon: "filter" as IconName, run: () => setView({ team: x }) })),
    ],
    { label: "Filter per tim", align: "end" },
  );
}
function accountMenu(el: HTMLElement) {
  const t = getAppearance().theme;
  openMenu(
    el,
    [
      { head: `${person(S.me)!.name} · ${STUDIO.short}` },
      { label: `Terang${t === "light" ? "  ✓" : ""}`, icon: "sun", run: () => setTheme("light", el) },
      { label: `Gelap${t === "dark" ? "  ✓" : ""}`, icon: "moon", run: () => setTheme("dark", el) },
      { label: `Ikuti sistem${t === "system" ? "  ✓" : ""}`, icon: "monitor", run: () => setTheme("system", el) },
      { sep: true },
      { label: "Tampilan", icon: "sparkles", run: () => navigate("settings/appearance") },
      { label: "Profil Anda", icon: "user", run: () => navigate("settings/profile") },
      { label: "Pintasan keyboard", icon: "grid", kbd: "?", run: shortcuts },
      { sep: true },
      { label: "Keluar", icon: "logout", danger: true, run: signOut },
    ],
    { label: "Akun", align: "start" },
  );
}
function signOut() {
  closeAll();
  commit((s) => {
    s.signedIn = false;
  });
}
function shortcuts() {
  const keys = [
    ["⌘ K", "Cari orang, proyek, tugas, dan halaman"],
    ["/", "Cari"],
    ["N", "Tambah baru…"],
    ["[", "Ciutkan atau buka sidebar"],
    ["G lalu D", "Dasbor"],
    ["G lalu T", "Pelacakan waktu"],
    ["G lalu A", "Kehadiran"],
    ["G lalu E", "Karyawan"],
    ["G lalu P", "Proyek"],
    ["G lalu K", "Tugas"],
    ["G lalu O", "Manajemen kantor"],
    ["G lalu L", "Cuti & hari libur"],
    ["G lalu R", "Laporan"],
    ["G lalu S", "Pengaturan"],
    ["Esc", "Tutup"],
    ["?", "Daftar ini"],
  ];
  openModal({
    title: "Pintasan keyboard",
    body: () => (
      <div className="keys">
        {keys.map(([k, t]) => (
          <div key={k} className="row-set">
            <span className="row-set__text">
              <b>{t}</b>
            </span>
            <span className="kbd">{k}</span>
          </div>
        ))}
      </div>
    ),
  });
}
function noticesPop(el: HTMLElement) {
  openPop(el, (close) => <Notices close={close} />, { align: "end", className: "notices", label: "Notifikasi" });
}
function Notices({ close }: { close: () => void }) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const kids = ref.current ? [...ref.current.children] : [];
    if (!reduced()) gsap.fromTo(kids, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out", stagger: 0.04, delay: 0.08, clearProps: "transform,opacity" });
  }, []);
  return (
    <>
      <div className="notices__head">
        <b>Notifikasi</b>
        {unreadCount() > 0 && (
          <button type="button" className="linkbtn" onClick={readAllNotices}>
            Tandai semua dibaca
          </button>
        )}
      </div>
      <div className="notices__list" ref={ref}>
        {S.notices.length === 0 && (
          <p className="muted" style={{ padding: "8px 10px 14px" }}>
            Semua sudah dibaca.
          </p>
        )}
        {S.notices.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`notice${n.read ? "" : " is-unread"}`}
            onClick={() => {
              commit(() => {
                n.read = true;
              });
              close();
              if (n.href) navigate(n.href);
            }}
          >
            <span className={`notice__ico tone--${n.tone}`}>
              <Icon name={n.icon as IconName} />
            </span>
            <span className="notice__text">
              <b>{n.title}</b>
              <p>{n.body}</p>
              <small>{ago(n.t)}</small>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
function addNewMenu(el: HTMLElement, align: "start" | "end" = "end") {
  openMenu(el, [{ head: "Tambah baru" }, ...ADD_NEW.map(([icon, label, run]) => ({ icon, label, run }))], { align, label: "Tambah baru" });
}

/* ---------------- Top bars ---------------- */

function Topbar({ page }: { page: string }) {
  useData();
  const bell = useRef<HTMLButtonElement>(null);
  const n = unreadCount();
  const prev = useRef(n);
  useLayoutEffect(() => {
    if (n > prev.current && bell.current && !reduced())
      gsap.fromTo(bell.current.querySelector("svg"), { rotation: 0 }, { keyframes: { rotation: [0, 16, -14, 10, -6, 0] }, duration: 0.8, ease: "power2.out", transformOrigin: "50% 10%" });
    prev.current = n;
  }, [n]);
  const team = S.view.team;
  return (
    <header className="topbar">
      <button type="button" className="search" onClick={() => openFinder()} aria-label="Cari karyawan, proyek, tugas (⌘K)" data-tip="Cari  ⌘K">
        <Icon name="search" />
        <span>Cari karyawan, proyek, tugas…</span>
        <span className="kbd">⌘K</span>
      </button>
      <span className="topbar__gap" />
      <button type="button" className="tchip" aria-haspopup="menu" aria-label={`Rentang tanggal: ${range().label}`} onClick={(e) => rangeMenu(e.currentTarget)}>
        <Icon name="calendar" />
        <span className="tchip__label">{range().label}</span>
        <Icon name="down" />
      </button>
      <button type="button" className="tchip" aria-haspopup="menu" aria-label={`Filter per tim: ${team === "all" ? "semua tim" : team}`} onClick={(e) => teamMenu(e.currentTarget)}>
        <Icon name="filter" />
        <span className="tchip__label">{team === "all" ? "Filter" : team}</span>
        {team !== "all" && <span className="tchip__n">1</span>}
      </button>
      <button
        type="button"
        className="tbtn"
        ref={bell}
        aria-label={`Notifikasi${n ? `, ${n} belum dibaca` : ""}`}
        data-tip="Notifikasi"
        onClick={(e) => {
          bump(e.currentTarget);
          noticesPop(e.currentTarget);
        }}
      >
        <Icon name="bell" />
        {n > 0 && <span className="tbtn__dot" />}
      </button>
      <ThemeSwitch />
      <a className="tbtn" href={href("settings", "appearance")} aria-label="Pengaturan dan tampilan" data-tip="Pengaturan & tampilan" aria-current={page === "settings" ? "page" : undefined} onClick={(e) => bump(e.currentTarget)}>
        <Icon name="gear" />
      </a>
      <button type="button" className="btn btn--primary addnew magnetic" aria-haspopup="menu" onClick={(e) => addNewMenu(e.currentTarget)}>
        <Icon name="plus" />
        <span className="addnew__label">Tambah Baru</span>
        <Icon name="down" />
      </button>
    </header>
  );
}
function PhoneTop({ page }: { page: string }) {
  useData();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const f = () => ref.current?.classList.toggle("is-stuck", scrollY > 4);
    addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, []);
  const n = unreadCount();
  return (
    <header className="top" ref={ref}>
      <a className="top__brand" href={href("dashboard")} aria-label="NTADASH — Dasbor">
        <Logo />
      </a>
      <span className="top__page" aria-hidden="true">
        {LABEL[page]}
      </span>
      <button type="button" className="tbtn" aria-label="Cari" onClick={() => openFinder()}>
        <Icon name="search" />
      </button>
      <button type="button" className="tbtn" aria-label={`Notifikasi${n ? `, ${n} belum dibaca` : ""}`} onClick={(e) => noticesPop(e.currentTarget)}>
        <Icon name="bell" />
        {n > 0 && <span className="tbtn__dot" />}
      </button>
      <ThemeSwitch />
      <a className="tbtn" href={href("settings", "appearance")} aria-label="Pengaturan dan tampilan" aria-current={page === "settings" ? "page" : undefined}>
        <Icon name="gear" />
      </a>
    </header>
  );
}
const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: "dashboard", label: "Beranda", icon: "homeSq" },
  { id: "time", label: "Waktu", icon: "clock" },
  { id: "attendance", label: "Kehadiran", icon: "calendar" },
  { id: "tasks", label: "Tugas", icon: "clipCheck" },
];
function Tabbar({ page, onMore }: { page: string; onMore: () => void }) {
  const pill = useRef<HTMLSpanElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const first = useRef(true);
  const inTabs = TABS.some((t) => t.id === page);
  const pageRef = useRef(page);
  pageRef.current = page;
  const target = () => bar.current?.querySelector<HTMLElement>(TABS.some((t) => t.id === pageRef.current) ? `[data-id="${pageRef.current}"]` : ".tabbar__more");
  const place = (animate: boolean) => {
    movePill(pill.current, target(), { animate, radius: 17 });
    const t = target();
    const i = ink.current;
    if (!t || !i) return;
    const l = t.offsetLeft - i.offsetLeft;
    const clip = `inset(0px ${i.offsetWidth - l - t.offsetWidth}px 0px ${l}px round 17px)`;
    if (!animate || reduced()) gsap.set(i, { clipPath: clip });
    else gsap.to(i, { clipPath: clip, duration: 0.45, ease: "power3.inOut" });
  };
  useLayoutEffect(() => {
    place(!first.current);
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
  useEffect(() => {
    const ro = new ResizeObserver(() => place(false));
    if (bar.current) ro.observe(bar.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <nav className="tabbar" ref={bar} aria-label="Navigasi cepat">
      <span className="tabbar__pill" ref={pill} />
      {TABS.map((t) => (
        <a key={t.id} data-id={t.id} href={href(t.id)} aria-current={t.id === page ? "page" : undefined}>
          <Icon name={t.icon} />
          {t.label}
        </a>
      ))}
      <button type="button" className="tabbar__more" aria-current={inTabs ? undefined : "page"} onClick={onMore}>
        <Icon name="more" />
        Lainnya
      </button>
      <span className="tabbar__ink" ref={ink} aria-hidden="true">
        {TABS.map((t) => (
          <span key={t.id}>
            <Icon name={t.icon} />
            {t.label}
          </span>
        ))}
        <span>
          <Icon name="more" />
          Lainnya
        </span>
      </span>
    </nav>
  );
}
function allPages(page: string, sub: string) {
  openDrawer({
    title: "NTADASH",
    sub: `${STUDIO.short} · semua halaman`,
    body: (close) => (
      <div className="allpages">
        <div className="allpages__new">
          {ADD_NEW.slice(0, 3).map(([icon, label, run]) => (
            <button
              key={label}
              type="button"
              className="allpages__btn"
              onClick={() => {
                close();
                run();
              }}
            >
              <Icon name={icon} />
              {label}
            </button>
          ))}
        </div>
        {NAV.map((n) => (
          <section key={n.id} className={`allpages__area${n.id === page ? " is-on" : ""}`}>
            <a className="allpages__head" href={href(n.id)} onClick={close} aria-current={n.id === page && !SUBS[n.id] ? "page" : undefined}>
              <span className="allpages__ico">
                <Icon name={n.icon} size="sm" />
              </span>
              <b>{n.label}</b>
              {n.count && n.count() > 0 ? <span className="badge">{n.count()}</span> : null}
            </a>
            {SUBS[n.id] && (
              <div className="allpages__subs">
                {SUBS[n.id].map((s) => (
                  <a key={s.id} href={href(n.id, s.id)} aria-current={n.id === page && s.id === sub ? "page" : undefined} onClick={close}>
                    {s.label}
                  </a>
                ))}
              </div>
            )}
          </section>
        ))}
        <div className="allpages__theme">
          <span>
            <Icon name="moon" size="sm" /> Mode gelap
          </span>
          <Switch checked={isDark()} label="Mode gelap" onChange={(v) => setTheme(v ? "dark" : "light")} />
        </div>
      </div>
    ),
  });
}

/* ---------------- Sign in ---------------- */

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
function check(email: string, pw: string) {
  const e: Record<string, string | undefined> = {};
  if (!email.trim()) e.email = "Masukkan alamat email Anda.";
  else if (!EMAIL.test(email.trim())) e.email = "Format alamat email tidak valid.";
  if (!pw) e.password = "Masukkan kata sandi Anda.";
  else if (pw.length < 8) e.password = "Kata sandi minimal 8 karakter.";
  return e;
}
function SignIn() {
  const card = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<"in" | "forgot" | "sent">("in");
  const [email, setEmail] = useState(LOGIN.email);
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errs, setErrs] = useState<Record<string, string | undefined>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  useLayoutEffect(() => {
    if (card.current) gsap.fromTo(card.current.children, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: dur(0.6), stagger: dur(0.05), ease: "expo.out", clearProps: "transform,opacity" });
  }, [mode]);
  const blur = (k: string) => {
    const e = check(email, pw);
    setErrs((x) => ({ ...x, [k]: e[k], form: undefined }));
  };
  const focusBad = (e: Record<string, string | undefined>) => {
    const id = e.email ? "si-email" : e.password ? "si-pw" : null;
    if (id) document.getElementById(id)?.focus();
  };
  const show_ = (k: string) => (touched[k] || errs.form ? errs[k] : undefined);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    if (mode !== "in") {
      const e = EMAIL.test(email.trim()) ? {} : { email: email.trim() ? "Format alamat email tidak valid." : "Masukkan alamat email Anda." };
      setErrs(e);
      setTouched({ email: true });
      if (e.email) {
        focusBad(e);
        shake(card.current);
        return;
      }
      setBusy(true);
      await wait(650);
      setBusy(false);
      setMode("sent");
      return;
    }
    const e = check(email, pw);
    setErrs(e);
    setTouched({ email: true, password: true });
    if (e.email || e.password) {
      focusBad(e);
      shake(card.current);
      return;
    }
    setBusy(true);
    await wait(650);
    const bad = email.trim().toLowerCase() !== LOGIN.email ? { email: "Tidak ada akun NTADASH dengan email ini." } : pw !== LOGIN.password ? { password: "Kata sandi salah. Periksa caps lock, atau atur ulang di bawah." } : null;
    if (bad) {
      setErrs(bad);
      setBusy(false);
      shake(card.current);
      focusBad(bad);
      return;
    }
    gsap.to(card.current, {
      scale: 0.97,
      y: 10,
      opacity: 0,
      duration: dur(0.3),
      ease: "power2.in",
      onComplete: () => {
        commit((s) => {
          s.signedIn = true;
        });
        toast(`Selamat datang kembali, ${person(S.me)!.name.split(" ")[0]}`);
      },
    });
  };
  const spin = (t: string) => (
    <>
      <span className="spin" aria-hidden="true" />
      {t}
    </>
  );
  return (
    <div className="signin" role="dialog" aria-modal="true" aria-labelledby="si-title">
      <figure className="signin__photo is-empty">
        <figcaption>
          <b>{STUDIO.name}</b>
          <small>
            {openTasks().length} tugas terbuka · {waitingSheets().length} timesheet perlu disetujui
          </small>
        </figcaption>
        <span className="signin__quote">
          Setiap jam,
          <br />
          setiap orang,
          <br />
          dalam satu tampilan.
        </span>
      </figure>
      <form className="signin__card" ref={card} onSubmit={submit} noValidate>
        <span className="signin__brand">
          <Logo />
          <b>NTADASH</b>
        </span>
        {mode === "in" && (
          <>
            <h1 id="si-title">Selamat datang kembali</h1>
            <p className="signin__lead">Masuk ke ruang kerja {STUDIO.short}.</p>
            <label className="field">
              <span>Email kantor</span>
              <input
                id="si-email"
                className={`input${show_("email") ? " is-bad" : ""}`}
                type="email"
                autoComplete="username"
                required
                value={email}
                aria-invalid={!!show_("email")}
                aria-describedby={show_("email") ? "si-email-err" : undefined}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => {
                  setTouched((x) => ({ ...x, email: true }));
                  blur("email");
                }}
              />
              {show_("email") && (
                <small className="bad" id="si-email-err" role="alert">
                  {show_("email")}
                </small>
              )}
            </label>
            <label className="field">
              <span>Kata sandi</span>
              <span className="pw">
                <input
                  id="si-pw"
                  className={`input${show_("password") ? " is-bad" : ""}`}
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  minLength={8}
                  value={pw}
                  aria-invalid={!!show_("password")}
                  aria-describedby={show_("password") ? "si-pw-err" : undefined}
                  onChange={(e) => setPw(e.target.value)}
                  onBlur={() => {
                    setTouched((x) => ({ ...x, password: true }));
                    blur("password");
                  }}
                />
                <button type="button" className="pw__eye" aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={show} onClick={() => setShow((v) => !v)}>
                  <Icon name={show ? "eyeOff" : "eye"} />
                </button>
              </span>
              {show_("password") && (
                <small className="bad" id="si-pw-err" role="alert">
                  {show_("password")}
                </small>
              )}
            </label>
            <div className="signin__row">
              <label className="signin__remember">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me
              </label>
              <button
                type="button"
                className="linkbtn"
                onClick={() => {
                  setErrs({});
                  setTouched({});
                  setMode("forgot");
                }}
              >
                Lupa kata sandi?
              </button>
            </div>
            <button type="submit" className="btn btn--primary btn--lg btn--block" aria-busy={busy} disabled={busy}>
              {busy ? spin("Sedang masuk…") : "Masuk"}
            </button>
            <p className="signin__hint">
              Demo: <b>{LOGIN.email}</b> · kata sandi <b>{LOGIN.password}</b>
            </p>
          </>
        )}
        {mode === "forgot" && (
          <>
            <h1 id="si-title">Atur ulang kata sandi</h1>
            <p className="signin__lead">Kami akan mengirim tautan yang berlaku selama 30 menit.</p>
            <label className="field">
              <span>Email kantor</span>
              <input id="si-email" className={`input${errs.email ? " is-bad" : ""}`} type="email" autoComplete="username" required value={email} aria-invalid={!!errs.email} aria-describedby={errs.email ? "si-email-err" : undefined} onChange={(e) => setEmail(e.target.value)} />
              {errs.email && (
                <small className="bad" id="si-email-err" role="alert">
                  {errs.email}
                </small>
              )}
            </label>
            <button type="submit" className="btn btn--primary btn--lg btn--block" aria-busy={busy} disabled={busy}>
              {busy ? spin("Mengirim…") : "Kirim tautan reset"}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={() => {
                setErrs({});
                setMode("in");
              }}
            >
              <Icon name="back" />
              Kembali ke halaman masuk
            </button>
          </>
        )}
        {mode === "sent" && (
          <>
            <h1 id="si-title">Periksa kotak masuk Anda</h1>
            <p className="signin__lead">
              If <b>{email}</b> memiliki akun NTADASH, tautan reset sedang dikirim.
            </p>
            <button type="button" className="btn btn--primary btn--lg btn--block" onClick={() => setMode("in")}>
              Kembali ke halaman masuk
            </button>
          </>
        )}
        <small className="muted signin__date">{fmtDayLong(DEMO_NOW)}</small>
      </form>
    </div>
  );
}

/* ---------------- App ---------------- */

type Tip = { text: string; x: number; y: number; side: "right" | "below" };
export function App() {
  useData();
  const route = useRoute();
  const [folded, setFolded] = useState(loadMini);
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 999px)").matches);
  useEffect(() => {
    const mq = matchMedia("(max-width: 999px)");
    const f = () => setNarrow(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const mini = folded || narrow;
  const [tip, setTip] = useState<Tip | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const View = PAGE_VIEWS[route.page] ?? PAGE_VIEWS.dashboard;
  const signedIn = S.signedIn;

  useEffect(() => closePops(), [route.page, route.sub]);
  useLayoutEffect(() => {
    const s = SUBS[route.page]?.find((x) => x.id === route.sub)?.label;
    document.title = `${s ? `${s} · ` : ""}${LABEL[route.page]} — NTADASH`;
  }, [route.page, route.sub]);

  const foldedRef = useRef(folded);
  foldedRef.current = folded;
  const fold = () => {
    if (innerWidth < 1e3) return;
    const side = root.current?.querySelector<HTMLElement>(".side");
    const main = document.getElementById("main");
    const w0 = side?.offsetWidth ?? 0;
    flushSync(() => setFolded((v) => !v));
    try {
      localStorage.setItem(SIDE_KEY, foldedRef.current ? "mini" : "open");
    } catch {}
    const w1 = side?.offsetWidth ?? 0;
    if (reduced() || !main || !side) return;
    gsap.fromTo(main, { x: w0 - w1 }, { x: 0, duration: 0.6, ease: "expo.out", clearProps: "transform" });
    const body = side.querySelector(".side__body");
    if (w1 > w0) {
      gsap.fromTo(body, { clipPath: `inset(0px ${w1 - w0}px 0px 0px round 18px)` }, { clipPath: "inset(0px 0px 0px 0px round 18px)", duration: 0.6, ease: "expo.out", clearProps: "clipPath" });
      gsap.fromTo(side.querySelectorAll(".side__label, .side__brand b, .side__me .cell__text"), { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.45, delay: 0.1, stagger: 0.015, ease: "power3.out", clearProps: "transform,opacity" });
    } else gsap.fromTo(side.querySelectorAll(".side__item > .ico, .side__logo"), { x: (w0 - w1) / 2 }, { x: 0, duration: 0.55, ease: "expo.out", clearProps: "transform" });
  };
  const foldRef = useRef(fold);
  foldRef.current = fold;

  // Follow the OS when the theme is "system".
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const f = () => {
      if (getAppearance().theme === "system") setAppearance(getAppearance());
    };
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);

  // Shell entrance.
  useLayoutEffect(() => {
    if (!signedIn) return;
    const el = root.current!;
    const tl = gsap.timeline({ onComplete: () => void (shellReady.v = true) });
    if (isPhone()) {
      tl.fromTo(el.querySelectorAll(".top > *"), { opacity: 0 }, { opacity: 1, duration: dur(0.6), ease: "sine.out", stagger: dur(0.04), clearProps: "opacity" });
      tl.fromTo(el.querySelector(".tabbar"), { y: 90 }, { y: 0, duration: dur(0.7), ease: "expo.out", clearProps: "transform" }, dur(0.2));
    } else {
      tl.fromTo(el.querySelector(".side__body"), { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: dur(0.9), ease: "expo.out", clearProps: "transform,opacity" }, 0);
      tl.fromTo(el.querySelectorAll(".side__brand, .side__group, .side__foot"), { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: dur(0.5), ease: "power3.out", stagger: dur(0.035), clearProps: "transform,opacity" }, dur(0.18));
      tl.fromTo(el.querySelectorAll(".topbar > *:not(.topbar__gap)"), { y: -12, opacity: 0 }, { y: 0, opacity: 1, duration: dur(0.6), ease: "expo.out", stagger: dur(0.05), clearProps: "transform,opacity" }, dur(0.25));
    }
    return () => void tl.kill();
  }, [signedIn]);

  // Tooltips for [data-tip] in the sidebar and top bar.
  useEffect(() => {
    const over = (e: Event) => {
      const t = (e.target as Element).closest?.<HTMLElement>(".side [data-tip], .topbar [data-tip]");
      if (!t || innerWidth <= 760 || !t.dataset.tip) return;
      const r = t.getBoundingClientRect();
      setTip(t.closest(".side") ? { text: t.dataset.tip, x: r.right + 10, y: r.top + r.height / 2, side: "right" } : { text: t.dataset.tip, x: r.left + r.width / 2, y: r.bottom + 8, side: "below" });
    };
    const out = () => setTip(null);
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", over);
    document.addEventListener("pointerout", out);
    document.addEventListener("focusout", out);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("focusin", over);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("focusout", out);
    };
  }, []);
  const tipEl = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = tipEl.current;
    if (!tip || !el) return;
    if (tip.side === "below") {
      const w = el.offsetWidth;
      el.style.left = `${Math.max(8, Math.min(innerWidth - 8 - w, tip.x - w / 2))}px`;
    }
    gsap.fromTo(el, tip.side === "right" ? { opacity: 0, x: -6 } : { opacity: 0, y: -4 }, { opacity: 1, x: 0, y: 0, duration: dur(0.25), ease: "power3.out" });
  }, [tip?.text, tip?.x, tip?.y]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts.
  useEffect(() => {
    let g = 0;
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (S.signedIn) {
          e.preventDefault();
          openFinder();
        }
        return;
      }
      if ((e.target as Element).closest("input, textarea, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey || hasLayer() || !S.signedIn) return;
      if (e.key === "/") {
        e.preventDefault();
        openFinder();
      } else if (e.key === "?") shortcuts();
      else if (e.key === "[") foldRef.current();
      else if (e.key.toLowerCase() === "g") g = performance.now();
      else if (performance.now() - g < 900) {
        const to = ({ d: "dashboard", t: "time", a: "attendance", e: "employees", p: "projects", k: "tasks", o: "office", l: "leave", r: "reports", s: "settings" } as Record<string, string>)[e.key.toLowerCase()];
        if (to) navigate(to);
        g = 0;
      } else if (e.key.toLowerCase() === "n") {
        const b = document.querySelector<HTMLElement>(".addnew");
        if (b && b.offsetParent) addNewMenu(b);
      }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []);

  if (!S.signedIn)
    return (
      <div className="app" ref={root}>
        <SignIn />
        <Layers />
      </div>
    );
  return (
    <div className="app" ref={root}>
      <div className={`frame${mini ? " is-mini" : ""}`}>
        <Sidebar page={route.page} sub={route.sub} mini={mini} onFold={fold} />
        <PhoneTop page={route.page} />
        <main className="main" id="main">
          <Topbar page={route.page} />
          <div className="content">
            <Swap
              className="view"
              k={route.page}
              order={viewOrder(route.page, route.sub)}
              onSwap={() => {
                if (scrollY > 0) scrollTo({ top: 0 });
              }}
            >
              <Suspense fallback={null}>
                <View sub={route.sub} params={route.params} />
              </Suspense>
            </Swap>
          </div>
        </main>
      </div>
      <Tabbar page={route.page} onMore={() => allPages(route.page, route.sub)} />
      <FinderHost />
      <Layers />
      {tip && (
        <span className="tip" ref={tipEl} style={tip.side === "right" ? { left: tip.x, top: tip.y, translate: "0 -50%" } : { left: tip.x, top: tip.y }}>
          {tip.text}
        </span>
      )}
    </div>
  );
}

/** Boot: load saved appearance and apply it once on the client. */
export function bootAppearance() {
  const a = loadAppearance();
  const mode = resolveMode(a.theme);
  document.documentElement.dataset.theme = mode;
  applyVars(a, mode);
}

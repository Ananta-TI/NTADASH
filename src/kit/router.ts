"use client";

/* Client router: plain history API, same URL scheme as the original (page/sub/params?query). */

import { useCallback, useRef, useSyncExternalStore } from "react";

export const SUBS: Record<string, { id: string; label: string }[]> = {
  time: [
    { id: "timesheets", label: "Timesheet" },
    { id: "timer", label: "Timer langsung" },
    { id: "approvals", label: "Persetujuan" },
  ],
  attendance: [
    { id: "today", label: "Hari ini" },
    { id: "calendar", label: "Tampilan bulan" },
    { id: "shifts", label: "Shift" },
  ],
  employees: [
    { id: "directory", label: "Direktori" },
    { id: "teams", label: "Tim" },
    { id: "org", label: "Struktur organisasi" },
  ],
  projects: [
    { id: "all", label: "Semua proyek" },
    { id: "budgets", label: "Anggaran" },
    { id: "clients", label: "Klien" },
  ],
  tasks: [
    { id: "board", label: "Papan" },
    { id: "list", label: "Daftar" },
  ],
  office: [
    { id: "desks", label: "Meja" },
    { id: "rooms", label: "Ruang rapat" },
    { id: "equipment", label: "Inventaris" },
  ],
  leave: [
    { id: "requests", label: "Pengajuan" },
    { id: "calendar", label: "Kalender" },
    { id: "holidays", label: "Hari libur" },
  ],
  reports: [
    { id: "hours", label: "Jam kerja" },
    { id: "productivity", label: "Produktivitas" },
    { id: "export", label: "Ekspor" },
  ],
  settings: [
    { id: "profile", label: "Profil" },
    { id: "workspace", label: "Ruang kerja" },
    { id: "notifications", label: "Notifikasi" },
    { id: "appearance", label: "Tampilan" },
    { id: "data", label: "Data" },
  ],
};
export const PAGES = ["dashboard", "time", "attendance", "employees", "projects", "tasks", "office", "leave", "reports", "settings"];
export type Route = { page: string; sub: string; params: string[]; path: string; search: string };

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
export function parse(url: string): Route {
  const [path = "", search = ""] = url.replace(/^#?\/*/, "").split("?");
  const parts = path.split("/").filter(Boolean).map(decode);
  const known = PAGES.includes(parts[0]);
  const page = known ? parts[0] : "dashboard";
  const subs = SUBS[page];
  let sub = "";
  let params = known ? parts.slice(1) : [];
  if (subs) {
    const has = subs.some((s) => s.id === parts[1]);
    sub = has ? parts[1] : subs[0].id;
    params = has ? parts.slice(2) : [];
  }
  return { page, sub, params, path, search };
}
const toUrl = (p: string) => `/${p.replace(/^#?\/*/, "")}`;
/** Build an in-app href from path pieces. */
export const href = (...parts: (string | number | undefined | false)[]) =>
  toUrl(
    parts
      .filter(Boolean)
      .map((p) => String(p).split("/").map(encodeURIComponent).join("/"))
      .join("/"),
  );
export function currentPath() {
  const p = location.pathname.replace(/^\//, "");
  const q = new URLSearchParams(location.search);
  ["record", "theme", "rail"].forEach((k) => q.delete(k));
  const s = q.toString();
  return p.replace(/^index\.html$/, "") + (s ? `?${s}` : "");
}

const isBrowser = typeof window !== "undefined";
let route: Route = parse(isBrowser ? currentPath() : "");
const subs = new Set<() => void>();
function sync() {
  const r = parse(currentPath());
  if (r.path === route.path && r.search === route.search) return;
  route = r;
  subs.forEach((f) => f());
}
if (isBrowser) {
  addEventListener("popstate", sync);
  // In-app links navigate without a reload.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || /\.[a-z0-9]+$/i.test(u.pathname)) return;
    e.preventDefault();
    navigate(u.pathname.slice(1) + u.search);
  });
}
export const useRoute = () =>
  useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => route,
    () => route,
  );
export const getRoute = () => route;
export function navigate(to: string, { replace = false } = {}) {
  const p = to.replace(/^#?\/*/, "");
  if (p === currentPath()) return;
  history[replace ? "replaceState" : "pushState"](history.state, "", toUrl(p));
  sync();
}
/** Keep the current query string when moving to `path`. */
export const withSearch = (path: string) => (route.search ? `${path}?${route.search}` : path);
export function setQuery(q: Record<string, string | null | undefined>) {
  const [path = "", search = ""] = currentPath().split("?");
  const sp = new URLSearchParams(search);
  for (const [k, v] of Object.entries(q)) {
    if (v == null || v === "") sp.delete(k);
    else sp.set(k, v);
  }
  const s = sp.toString();
  navigate(path + (s ? `?${s}` : ""), { replace: true });
}
/** A query-string backed piece of state, scoped to the page it was created on. */
export function useQuery(key: string, fallback: string): [string, (v: string) => void] {
  const page = useRef(route.page);
  const last = useRef(new URLSearchParams(route.search).get(key) ?? fallback);
  const value = useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => {
      if (route.page === page.current) last.current = new URLSearchParams(route.search).get(key) ?? fallback;
      return last.current;
    },
    () => last.current,
  );
  const set = useCallback((v: string) => setQuery({ [key]: v === fallback ? null : v }), [key, fallback]);
  return [value, set];
}

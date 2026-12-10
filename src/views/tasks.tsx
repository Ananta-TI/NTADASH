"use client";

import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { flushSync } from "react-dom";
import type { ViewProps } from ".";
import { deleteTask, moveTask, person, project, S, toggleTask, useData } from "@/kit/data";
import { fmtDate, prioLabel } from "@/kit/format";
import { openNewTask } from "@/kit/forms";
import { Icon } from "@/kit/icon";
import { openMenu, toast } from "@/kit/layers";
import { bump, fadeIn, Flip, gsap, qsa, reduced, revealCards } from "@/kit/motion";
import { href, useQuery } from "@/kit/router";
import { now, TODAY } from "@/kit/time";
import type { Task, TaskStatus } from "@/kit/types";
import { Avatar, Empty, PageHead, SearchInput, SubTabs, TabView, usePlay } from "@/kit/ui";

const COLS: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "Akan dikerjakan" },
  { id: "doing", label: "Dikerjakan" },
  { id: "review", label: "Ditinjau" },
  { id: "done", label: "Selesai" },
];
const LABEL = Object.fromEntries(COLS.map((c) => [c.id, c.label])) as Record<TaskStatus, string>;
const RANK: Record<string, number> = { High: 0, Medium: 1, Low: 2 };
const dueText = (t: Task) => (t.status === "done" ? `Selesai ${fmtDate(t.doneAt ?? t.due)}` : t.due < TODAY ? "Terlambat" : t.due < TODAY + 864e5 ? "Hari ini" : fmtDate(t.due));

function useFilters() {
  const [who, setWho] = useQuery("who", "all");
  const [proj, setProj] = useQuery("project", "all");
  const [prio, setPrio] = useQuery("priority", "all");
  return {
    ok: (t: Task) => (who === "all" || t.assignee === who) && (proj === "all" || t.project === proj) && (prio === "all" || t.priority === prio),
    bar: (
      <>
        <select className="select select--sm" aria-label="Penanggung jawab" value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="all">Semua orang</option>
          {S.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select className="select select--sm" aria-label="Proyek" value={proj} onChange={(e) => setProj(e.target.value)}>
          <option value="all">Semua proyek</option>
          {S.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select className="select select--sm" aria-label="Prioritas" value={prio} onChange={(e) => setPrio(e.target.value)}>
          <option value="all">Semua prioritas</option>
          {["High", "Medium", "Low"].map((p) => (
            <option key={p} value={p}>{prioLabel(p)}</option>
          ))}
        </select>
      </>
    ),
    any: who !== "all" || proj !== "all" || prio !== "all",
    clear: () => {
      setWho("all");
      setProj("all");
      setPrio("all");
    },
  };
}

function move(t: Task, to: TaskStatus, board: HTMLElement | null) {
  if (t.status === to) return;
  const state = board && !reduced() ? Flip.getState(board.querySelectorAll(".kcard")) : null;
  let undo: (() => void) | null = null;
  flushSync(() => {
    undo = moveTask(t.id, to);
  });
  if (state) Flip.from(state, { duration: 0.55, ease: "expo.out", zIndex: 5, onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.4 }) });
  const u = undo as (() => void) | null;
  toast(`“${t.title}” → ${LABEL[to]}`, {
    undo: u
      ? () => {
          const s = board && !reduced() ? Flip.getState(board.querySelectorAll(".kcard")) : null;
          flushSync(u);
          if (s) Flip.from(s, { duration: 0.5, ease: "expo.out" });
        }
      : undefined,
  });
}

type Drag = { id: string; el: HTMLElement; x: number; y: number; on: boolean; over: HTMLElement | null };
function Board() {
  useData();
  const f = useFilters();
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const colAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest(".kcol") as HTMLElement | null) ?? null;
  const down = (e: RPointerEvent<HTMLLIElement>, t: Task) => {
    if (e.pointerType === "touch" || e.button !== 0 || (e.target as HTMLElement).closest("button, a")) return;
    drag.current = { id: t.id, el: e.currentTarget, x: e.clientX, y: e.clientY, on: false, over: null };
    const mv = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = ev.clientX - d.x;
      const dy = ev.clientY - d.y;
      if (!d.on && Math.hypot(dx, dy) < 6) return;
      if (!d.on) {
        d.on = true;
        d.el.classList.add("is-drag");
        board.current?.classList.add("is-dragging");
      }
      gsap.set(d.el, { x: dx, y: dy, rotation: Math.max(-4, Math.min(4, dx * 0.02)), zIndex: 20 });
      const c = colAt(ev.clientX, ev.clientY);
      if (c !== d.over) {
        d.over?.classList.remove("is-over");
        c?.classList.add("is-over");
        d.over = c;
      }
    };
    const up = () => {
      removeEventListener("pointermove", mv);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      const d = drag.current;
      drag.current = null;
      if (!d || !d.on) return;
      d.el.classList.remove("is-drag");
      board.current?.classList.remove("is-dragging");
      d.over?.classList.remove("is-over");
      const to = d.over?.dataset.status as TaskStatus | undefined;
      const task = S.tasks.find((x) => x.id === d.id);
      if (task && to && to !== task.status) {
        move(task, to, board.current);
        gsap.set(d.el, { clearProps: "transform,zIndex" });
      } else gsap.to(d.el, { x: 0, y: 0, rotation: 0, duration: 0.5, ease: "back.out(1.6)", clearProps: "transform,zIndex" });
    };
    addEventListener("pointermove", mv);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };
  const menu = (t: Task, el: HTMLElement) =>
    openMenu(
      el,
      [
        { head: "Pindahkan ke" },
        ...COLS.filter((c) => c.id !== t.status).map((c) => ({ label: c.label, icon: "arrowR" as const, run: () => move(t, c.id, board.current) })),
        { sep: true },
        { label: "Hapus tugas", icon: "trash", danger: true, run: () => toast("Tugas dihapus", { undo: deleteTask(t.id) ?? undefined }) },
      ],
      { label: `${t.title} actions`, align: "end" },
    );
  const list = S.tasks.filter(f.ok);
  return (
    <>
      <div className="toolbar">
        {f.bar}
        {f.any && (
          <button type="button" className="btn btn--sm btn--ghost" onClick={f.clear}>
            Hapus filter
          </button>
        )}
        <span className="muted toolbar__end kboard__hint">
          <Icon name="drag" size="sm" />
          Seret kartu untuk memindahkannya
        </span>
      </div>
      <div className="kboard" ref={board}>
        {COLS.map((col) => {
          let items = list.filter((t) => t.status === col.id);
          const total = items.length;
          items = col.id === "done" ? items.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)).slice(0, 6) : items.sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.due - b.due);
          return (
            <section key={col.id} className={`kcol kcol--${col.id}`} data-status={col.id} aria-label={col.label}>
              <header className="kcol__head">
                <b>{col.label}</b>
                <span className="badge">{total}</span>
                {col.id !== "done" && (
                  <button
                    type="button"
                    className="ibtn ibtn--sm ibtn--flat"
                    aria-label={`Tambah tugas ke ${col.label}`}
                    onClick={(e) => {
                      bump(e.currentTarget);
                      openNewTask({ status: col.id });
                    }}
                  >
                    <Icon name="plus" />
                  </button>
                )}
              </header>
              <ul className="kcol__list">
                {items.map((t) => {
                  const p = project(t.project)!;
                  const a = person(t.assignee)!;
                  const late = t.status !== "done" && t.due < now();
                  return (
                    <li key={t.id} className={`kcard${t.status === "done" ? " is-done" : ""}`} data-flip-id={t.id} onPointerDown={(e) => down(e, t)}>
                      <span className="kcard__top">
                        <span className="kcard__proj">
                          <i className={`pmark pmark--${p.hue}`} />
                          {p.name}
                        </span>
                        <button type="button" className="dots" aria-label={`Pindahkan atau hapus “${t.title}”`} onClick={(e) => menu(t, e.currentTarget)}>
                          <Icon name="dots" />
                        </button>
                      </span>
                      <b className="kcard__title">{t.title}</b>
                      <span className="kcard__foot">
                        <Avatar name={a.name} photo={a.photo} size="sm" />
                        <small className={late ? "bad" : "muted"}>
                          <Icon name="calendar" size="sm" />
                          {dueText(t)}
                        </small>
                        <small className="muted">{t.est}j</small>
                        <span className={`prio prio--${t.priority}`}>{prioLabel(t.priority)}</span>
                      </span>
                    </li>
                  );
                })}
                {!items.length && <li className="kcol__empty">{f.any ? "Tidak ada yang cocok" : col.id === "done" ? "Belum ada yang selesai" : "Letakkan kartu di sini"}</li>}
                {col.id === "done" && total > items.length && (
                  <li className="kcol__more">
                    <a href={`${href("tasks", "list")}?status=done`}>{total - items.length} lainnya di daftar</a>
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function List() {
  useData();
  const f = useFilters();
  const [q, setQ] = useQuery("q", "");
  const [status, setStatus] = useQuery("status", "open");
  const [sort, setSort] = useQuery("sort", "due");
  const [group, setGroup] = useQuery("group", "none");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const needle = q.trim().toLowerCase();
  const list = S.tasks
    .filter(
      (t) =>
        f.ok(t) &&
        (status === "all" || (status === "done" ? t.status === "done" : t.status !== "done")) &&
        (!needle || [t.title, project(t.project)?.name ?? "", person(t.assignee)?.name ?? ""].some((s) => s.toLowerCase().includes(needle))),
    )
    .sort((a, b) =>
      sort === "priority"
        ? RANK[a.priority] - RANK[b.priority] || a.due - b.due
        : sort === "title"
          ? a.title.localeCompare(b.title)
          : sort === "assignee"
            ? (person(a.assignee)?.name ?? "").localeCompare(person(b.assignee)?.name ?? "")
            : status === "done"
              ? (b.doneAt ?? 0) - (a.doneAt ?? 0)
              : a.due - b.due,
    );
  const groups: [string, Task[]][] =
    group === "none"
      ? [["", list]]
      : [
          ...list.reduce((m, t) => {
            const k = group === "project" ? t.project : t.assignee;
            m.set(k, [...(m.get(k) ?? []), t]);
            return m;
          }, new Map<string, Task[]>()),
        ];
  const ids = new Set(list.map((t) => t.id));
  const picked = [...sel].filter((id) => ids.has(id));
  const all = list.length > 0 && picked.length === list.length;
  const flip = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const markDone = () => {
    const undos = picked.map((id) => (S.tasks.find((t) => t.id === id)?.status === "done" ? null : moveTask(id, "done"))).filter(Boolean) as (() => void)[];
    setSel(new Set());
    toast(`${undos.length} tugas selesai`, { undo: () => undos.reverse().forEach((u) => u()) });
  };
  const remove = () => {
    const undos = picked.map((id) => deleteTask(id)).filter(Boolean) as (() => void)[];
    setSel(new Set());
    toast(`${undos.length} tugas dihapus`, { undo: () => undos.reverse().forEach((u) => u()) });
  };
  const toggle = (t: Task) => {
    const u = toggleTask(t.id);
    toast(t.status === "done" ? `“${t.title}” dibuka kembali` : `“${t.title}” selesai`, { undo: u ?? undefined });
  };
  const filtered = !!needle || f.any;
  return (
    <>
      <div className="toolbar">
        <div className="toolbar__search">
          <SearchInput value={q} onChange={setQ} placeholder="Cari tugas, proyek, atau orang" />
        </div>
        <select className="select select--sm" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="open">Terbuka</option>
          <option value="done">Selesai</option>
          <option value="all">Semua</option>
        </select>
        {f.bar}
        <select className="select select--sm" aria-label="Urutkan" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="due">Urutkan: tenggat</option>
          <option value="priority">Urutkan: prioritas</option>
          <option value="title">Urutkan: nama</option>
          <option value="assignee">Urutkan: penanggung jawab</option>
        </select>
        <select className="select select--sm" aria-label="Kelompokkan" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="none">Tanpa grup</option>
          <option value="project">Per proyek</option>
          <option value="assignee">Per penanggung jawab</option>
        </select>
      </div>
      {picked.length > 0 && (
        <div className="kbulk" role="region" aria-label="Tugas terpilih">
          <b>{picked.length} dipilih</b>
          <button type="button" className="btn btn--sm" onClick={markDone}>
            <Icon name="check" />
            Tandai selesai
          </button>
          <button type="button" className="btn btn--sm btn--danger" onClick={remove}>
            <Icon name="trash" />
            Hapus
          </button>
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSel(new Set())}>
            Hapus filter
          </button>
        </div>
      )}
      <section className="card card--flush">
        {list.length ? (
          <div className="table-wrap">
            <table className="table table--cards klist">
              <thead>
                <tr>
                  <th className="klist__sel">
                    <button type="button" className="checkbox" role="checkbox" aria-checked={all} aria-label="Pilih semua" onClick={() => setSel(all ? new Set() : new Set(list.map((t) => t.id)))}>
                      <Icon name="check" />
                    </button>
                  </th>
                  <th>Tugas</th>
                  <th data-hide-phone className="klist__projcol">
                    Proyek
                  </th>
                  <th>Penanggung jawab</th>
                  <th>Tenggat</th>
                  <th>Prioritas</th>
                  <th data-hide-phone className="klist__statcol">
                    Status
                  </th>
                </tr>
              </thead>
              {groups.map(([k, ts]) => (
                <tbody key={k || "all"}>
                  {group !== "none" && (
                    <tr className="klist__group">
                      <td colSpan={7}>
                        {group === "project" ? (
                          <span className="cell">
                            <i className={`pmark pmark--${project(k)?.hue}`} />
                            <b>{project(k)?.name}</b>
                            <span className="badge">{ts.length}</span>
                          </span>
                        ) : (
                          <span className="cell">
                            <Avatar name={person(k)?.name ?? ""} photo={person(k)?.photo} size="sm" />
                            <b>{person(k)?.name}</b>
                            <span className="badge">{ts.length}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  )}
                  {ts.map((t) => {
                    const a = person(t.assignee)!;
                    const p = project(t.project)!;
                    const late = t.status !== "done" && t.due < now();
                    return (
                      <tr key={t.id} className={`${t.status === "done" ? "is-done" : ""}${sel.has(t.id) ? " is-sel" : ""}`}>
                        <td className="klist__sel">
                          <button type="button" className="checkbox" role="checkbox" aria-checked={sel.has(t.id)} aria-label={`Select “${t.title}”`} onClick={() => flip(t.id)}>
                            <Icon name="check" />
                          </button>
                        </td>
                        <td>
                          <span className="klist__title">
                            <button
                              type="button"
                              className={`kdone${t.status === "done" ? " is-on" : ""}`}
                              aria-pressed={t.status === "done"}
                              aria-label={t.status === "done" ? `Buka kembali “${t.title}”` : `Tandai “${t.title}” selesai`}
                              onClick={(e) => {
                                bump(e.currentTarget);
                                toggle(t);
                              }}
                            >
                              <Icon name="check" />
                            </button>
                            <span className="klist__txt">
                              <b>{t.title}</b>
                              <small className="klist__proj">
                                <i className={`pmark pmark--${p.hue}`} />
                                {p.name}
                              </small>
                            </span>
                          </span>
                        </td>
                        <td data-hide-phone className="klist__projcol">
                          <span className="cell">
                            <i className={`pmark pmark--${p.hue}`} />
                            {p.name}
                          </span>
                        </td>
                        <td>
                          <span className="cell">
                            <Avatar name={a.name} photo={a.photo} size="sm" />
                            <span className="klist__who">{a.name}</span>
                          </span>
                        </td>
                        <td className={late ? "bad" : "muted"}>{dueText(t)}</td>
                        <td>
                          <span className={`prio prio--${t.priority}`}>{prioLabel(t.priority)}</span>
                        </td>
                        <td data-hide-phone className="klist__statcol">
                          <span className={`kstat kstat--${t.status}`}>{LABEL[t.status]}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </div>
        ) : (
          <Empty icon="clipCheck" title={filtered ? "Tidak ada tugas yang cocok" : status === "done" ? "Belum ada yang selesai" : "Tidak ada tugas terbuka"} body={filtered ? "Coba pencarian lain atau hapus filter." : undefined}>
            {filtered && (
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setQ("");
                  f.clear();
                }}
              >
                Hapus filter
              </button>
            )}
          </Empty>
        )}
      </section>
    </>
  );
}

export default function TasksView({ sub }: ViewProps) {
  useData();
  const ref = useRef<HTMLDivElement>(null);
  usePlay(ref, () => {});
  const open = S.tasks.filter((t) => t.status !== "done");
  const overdue = open.filter((t) => t.due < now()).length;
  return (
    <div className="page" ref={ref}>
      <PageHead title="Tugas" sub={`${open.length} terbuka · ${overdue} terlambat · ${S.tasks.filter((t) => t.status === "review").length} menunggu ditinjau`}>
        <button type="button" className="btn btn--primary magnetic" onClick={() => openNewTask()}>
          <Icon name="plus" />
          Tugas baru
        </button>
      </PageHead>
      <SubTabs page="tasks" sub={sub} />
      <TabView
        page="tasks"
        sub={sub}
        play={(root) => {
          revealCards(qsa(root, ".kcol, .card"));
          fadeIn(qsa(root, ".kcard, tbody tr"));
        }}
      >
        {sub === "list" ? <List /> : <Board />}
      </TabView>
    </div>
  );
}

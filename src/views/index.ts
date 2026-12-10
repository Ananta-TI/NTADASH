import type { ComponentType } from "react";
import { lazy } from "react";

export type ViewProps = { sub: string; params: string[] };
const L = (f: () => Promise<{ default: ComponentType<ViewProps> }>) => lazy(f);
export const PAGE_VIEWS: Record<string, ComponentType<ViewProps>> = {
  dashboard: L(() => import("./dashboard")),
  time: L(() => import("./time")),
  attendance: L(() => import("./attendance")),
  employees: L(() => import("./employees")),
  projects: L(() => import("./projects")),
  tasks: L(() => import("./tasks")),
  office: L(() => import("./office")),
  leave: L(() => import("./leave")),
  reports: L(() => import("./reports")),
  settings: L(() => import("./settings")),
};

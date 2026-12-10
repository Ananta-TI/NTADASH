export type Team = "Desain" | "Teknologi" | "Produk" | "Pemasaran" | "Operasional";
export type Hue = "peach" | "clay" | "sand" | "moss" | "teal" | "sky" | "slate";
export type ShiftId = "early" | "core" | "late" | "flex";
export type Shift = { id: ShiftId; name: string; start: number; end: number };

export type PersonSeed = {
  id: string;
  name: string;
  role: string;
  team: Team | string;
  photo?: string;
  place: "Kantor" | "Remote" | string;
  start: number;
  manager?: string;
  capacity?: number;
  cost?: number;
  shift?: ShiftId;
  skills: string[];
};
export type Person = PersonSeed & { capacity: number; cost: number; shift: ShiftId; email: string; phone: string };

export type Client = { id: string; name: string; contact: string; email: string; rate: number; city: string; since: number };

export type ProjectSeed = {
  id: string;
  name: string;
  client: string;
  hue: Hue;
  budget: number;
  status: "active" | "paused" | "done" | string;
  due: number;
  lead: string;
  billable: boolean;
  tasks: string[];
};
export type Project = ProjectSeed & { members: string[] };

export type EntryStatus = "approved" | "pending" | "draft" | "rejected";
export type Entry = {
  id: string;
  person: string;
  project: string;
  task: string;
  start: number;
  mins: number;
  billable: boolean;
  status: EntryStatus;
  note?: string;
};
export type Timer = { person: string; project: string; task: string; since: number };
export type PresenceState = "working" | "meeting" | "break" | "offline" | "leave";
export type Presence = { s: PresenceState; since: number };

export type TaskStatus = "todo" | "doing" | "review" | "done";
export type Priority = "High" | "Medium" | "Low";
export type Task = {
  id: string;
  title: string;
  project: string;
  assignee: string;
  priority: Priority;
  status: TaskStatus;
  est: number;
  due: number;
  created: number;
  doneAt?: number;
};

export type LeaveKind = "Tahunan" | "Sakit" | "Pribadi" | "Tanpa gaji" | "Melahirkan";
export type LeaveStatus = "approved" | "pending" | "declined";
export type Leave = {
  id: string;
  person: string;
  kind: LeaveKind;
  from: number;
  to: number;
  status: LeaveStatus;
  asked: number;
  note?: string;
};
export type Holiday = { id: string; name: string; t: number; half?: boolean };

export type Desk = { id: string; zone: string; x: number; y: number; fixed?: string; booked?: string };
export type Room = { id: string; name: string; seats: number; kit: string[]; floor: string };
export type Booking = { id: string; room: string; start: number; mins: number; title: string; by: string };
export type AssetStatus = "in use" | "spare" | "repair" | "retired";
export type Asset = {
  id: string;
  name: string;
  kind: string;
  tag: string;
  holder?: string;
  status: AssetStatus;
  bought: number;
  value: number;
};
export type Notice = {
  id: string;
  t: number;
  title: string;
  body: string;
  icon: string;
  tone: "accent" | "warn" | "bad" | "info" | "good";
  read: boolean;
  href: string;
};

export type RangeId = "last7" | "last30" | "month" | "lastmonth" | "last90";
export type Range = { from: number; to: number; days: number[]; label: string };

export type State = {
  signedIn: boolean;
  me: string;
  people: Person[];
  clients: Client[];
  projects: Project[];
  entries: Entry[];
  timers: Timer[];
  presence: Record<string, Presence>;
  tasks: Task[];
  leave: Leave[];
  holidays: Holiday[];
  desks: Desk[];
  rooms: Room[];
  bookings: Booking[];
  assets: Asset[];
  notices: Notice[];
  /** Attendance mark per person per day: P on time, L late, R remote, V leave, A absent, H holiday, W weekend, - not started. */
  att: Record<string, string>;
  /** Check-in minute per person per day. */
  checkIn: Record<string, number[]>;
  /** Productive hours per person per day. */
  hp: Record<string, number[]>;
  /** Idle hours per person per day. */
  ip: Record<string, number[]>;
  /** Hours per project per day. */
  ph: Record<string, number[]>;
  view: { range: RangeId; team: string };
  prefs: { approvals: boolean; late: boolean; leave: boolean; budget: boolean; digest: boolean; sound: boolean };
  work: { day: number; week: string; idle: number; rounding: number; overtime: boolean };
  seq: { e: number; k: number; l: number; b: number; a: number; n: number; pr: number };
};

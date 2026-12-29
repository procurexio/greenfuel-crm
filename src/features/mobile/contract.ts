// The answers of /api/v1. The mobile project keeps an exact copy of this file, so it has no imports.
// Add fields freely. Renaming or removing one breaks installed apps: make a new version instead.
export const contractVersion = 1;

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "RULE"
  | "STALE"
  | "DUPLICATE"
  | "KEY_REUSED"
  | "RATE_LIMITED"
  | "TOO_LARGE"
  | "INTERNAL";
export type ApiError = {
  error: { code: ErrorCode; message: string; fields?: Record<string, string> };
};
// Every command answers with the record to show next.
export type Saved = {
  id: string;
  replayed?: boolean;
  message?: string;
  link?: string;
};

export type RoleName =
  | "APPLICATION_ADMIN"
  | "DEVELOPER"
  | "PLANT_ADMIN"
  | "FIELD_ENGINEER"
  | "PLANT_TEAM"
  | "BRC";
// What the signed-in person may open. The app builds its menus from this list only.
export type Area =
  | "my-complaints"
  | "calendar"
  | "returns"
  | "incoming"
  | "complaints"
  | "pending"
  | "approvals"
  | "overview"
  | "reports"
  | "mail"
  | "activity"
  | "releases"
  | DirectoryKind;
export type Session = {
  user: {
    id: string;
    name: string;
    role: RoleName;
    roleName: string;
    plants: { id: string; name: string }[];
  };
  expiresAt: string;
  areas: Area[];
};
export type SignedIn = { token: string; session: Session };
export type SignInResult = SignedIn | { challenge: string; sentTo: string };

export type Option = { value: string; label: string; help?: string };
export type Fact = { label: string; value: string; link?: string };
export type Band = "Green" | "Yellow" | "Red" | "Critical Red";
export type Age = { days: number; band: Band; label: string };

export type FieldType =
  | "text"
  | "multiline"
  | "date"
  | "datetime"
  | "time"
  | "number"
  | "phone"
  | "email"
  | "url"
  | "select"
  | "plants"
  | "check"
  | "serial";
export type Field = {
  name: string;
  label: string;
  type: FieldType;
  hint?: string;
  required?: boolean;
  value?: string;
  min?: string;
  max?: string;
  maxLength?: number;
  readOnly?: boolean;
  options?: Option[];
  // Shown below "Add more detail".
  advanced?: boolean;
};
export type Command =
  | "visits"
  | "rtp"
  | "complaints"
  | "plant-receipts"
  | "repairs"
  | "dispatch"
  | "mail"
  | "push"
  | "releases"
  | "employee-links"
  | "dealer-portal"
  | `directory/${DirectoryKind}`;
// One thing this person may do now. The server decides which exist and checks them again on submit.
export type Action = {
  key: string;
  title: string;
  help?: string;
  button: string;
  danger?: boolean;
  notice?: string;
  command: Command;
  hidden: Record<string, string>;
  fields: Field[];
  // A purpose-built screen instead of a plain form.
  screen?: "visit-report";
};

export type Owner = "Admin" | "Engineer" | "Team" | "BRC";
export type WorkItem = {
  id: string;
  // The approved plant repair request. Plant Team and Repair Centre open a case with it.
  requestId: string | null;
  reference: string;
  status: string;
  statusLabel: string;
  customer: string;
  product: string;
  serial: string | null;
  issue: string;
  phone: string | null;
  place: string | null;
  plant: string;
  engineer: string | null;
  registeredAt: string;
  assignedAt?: string;
  due: string | null;
  time: string | null;
  closed: boolean;
  age: Age;
  step: {
    owner: Owner;
    ownerName: string;
    title: string;
    help: string;
    waiting: string;
  } | null;
};
export type Listing<T = WorkItem> = {
  items: T[];
  page: number;
  more: boolean;
  total?: number;
  stages?: Option[];
  counts?: { value: string; label: string; count: number }[];
};

export type Home = {
  name: string;
  today: string;
  batch: number;
  desks: {
    owner: Owner;
    more: boolean;
    mine: WorkItem[];
    waiting: WorkItem[];
  }[];
  // Complaints that name a product model the catalog does not have. IT only.
  catalog: {
    id: string;
    reference: string;
    model: string;
    note: string | null;
    plant: string;
    registeredAt: string;
  }[];
  counts: { label: string; value: string }[];
  unread: number;
  // Only until the person confirmed it once, here or on the web.
  welcome?: Welcome | null;
};
export type Welcome = {
  name: string;
  intro: string;
  steps: { title: string; text: string }[];
};
// The same for every account. "available" says whether this CRM can send emails at all.
export type Forgot = { available?: boolean };

export type Phase = {
  title: string;
  state: "done" | "current" | "next" | "stopped";
};
export type TimelineEvent = {
  key: string;
  title: string;
  at: string;
  by?: string;
  text?: string;
  facts?: Fact[];
};
export type Section = {
  key: string;
  title: string;
  note?: string;
  facts?: Fact[];
  events?: TimelineEvent[];
};
export type PhotoKind = "fault" | "serial" | "arrival" | "repair" | "other";
export type Room = {
  photoKinds: { value: PhotoKind; label: string }[];
  canWrite: boolean;
  photos: { id: string; label: string; by: string; at: string }[];
  notes: { id: string; body: string; by: string; own: boolean; at: string }[];
};
export type VisitContext = {
  id: string;
  assignmentId: string;
  version: number;
  issue: string;
  today: string;
  expectedSerial: string | null;
  // The product is not identified yet, so only the serial number may be recorded.
  inspectionOnly: boolean;
  planned: string;
};
export type Case = {
  desk: Owner;
  work: WorkItem;
  version: number;
  phases: Phase[];
  mine: boolean;
  notice: string | null;
  question: string | null;
  actions: Action[];
  other: Action[];
  visit: VisitContext | null;
  contact: {
    phone: string | null;
    email: string | null;
    address: string | null;
  };
  facts: Fact[];
  room: Room;
  sections: Section[];
  tags: string[];
  links: { title: string; desk: Owner; id: string }[];
  // Sheets that exist for this case. Missing on servers before this was added.
  papers?: { kind: string; title: string }[];
};
// A complete page for the print window of the phone.
export type PaperPage = { title: string; html: string };

export type Alert = {
  id: string;
  title: string;
  urgent: boolean;
  customer: string;
  reference: string;
  at: string;
  read: boolean;
  target: Target | null;
};
export type Alerts = {
  unread: number;
  page: number;
  more: boolean;
  items: Alert[];
};
// Where a notification or a search result opens. Resolved again on the server when tapped.
export type Target = { desk: Owner; id: string };
export type Hit = {
  id: string;
  target: Target | null;
  reference: string;
  customer: string;
  product: string;
  serial: string | null;
  status: string;
  closed: boolean;
};

export type CalendarWeek = {
  today: string;
  days: string[];
  previous: string;
  next: string;
  plants: Option[];
  plantId: string | null;
  engineers: { id: string; name: string }[];
  page: number;
  more: boolean;
  entries: {
    key: string;
    engineerId: string;
    customer: string;
    city: string | null;
    date: string;
    time: string | null;
    state: "booked" | "done" | "planned";
    target: Target | null;
  }[];
};

export type IntakeOptions = {
  today: string;
  plants: Option[];
  models: Option[];
  states: Option[];
  zones: Option[];
  dealers: (Option & { plantId: string })[];
  sources: Option[];
};
export type CustomerMatch = {
  id: string;
  name: string;
  code: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  postalCode: string;
  stateId: string;
};
export type UnitMatch = {
  id: string;
  serial: string;
  model: string;
  invoiceRef: string;
  purchaseDate: string;
};

export type DirectoryKind =
  | "employees"
  | "customers"
  | "dealers"
  | "units"
  | "models"
  | "plants"
  | "zones"
  | "states";
export type DirectoryRow = {
  id: string;
  title: string;
  subtitle: string;
  active: boolean;
  group?: string;
};
export type DirectoryList = {
  items: DirectoryRow[];
  page: number;
  more: boolean;
  total: number;
  filters: { name: string; label: string; options: Option[] }[];
  canAdd: boolean;
};
export type ProgressStep = {
  title: string;
  state: "done" | "current" | "problem" | "open";
  text: string;
};
export type DirectoryRecord = {
  id: string;
  title: string;
  subtitle: string;
  active: boolean;
  facts: Fact[];
  notice: string | null;
  // How far a new employee has come.
  progress?: ProgressStep[];
  actions: Action[];
  sections: Section[];
  portal?: { enabled: boolean; current: string; plantId: string } | null;
};

export type Overview = {
  plants: Option[];
  periods: Option[];
  tiles: { label: string; value: string; tone?: "bad" | "warn" }[];
  organization: { label: string; value: string }[];
  charts: {
    key: string;
    title: string;
    rows: { label: string; value: number }[];
  }[];
  trend: { label: string; registered: number; closed: number }[];
  critical: {
    id: string;
    reference: string;
    status: string;
    plant: string;
    age: Age;
  }[];
};
export type Report = {
  title: string;
  columns: string[];
  rows: string[][];
  total: number;
  page: number;
  more: boolean;
  summary: { label: string; value: string }[];
};
export type ReportFilters = {
  reports: Option[];
  periods: Option[];
  plants: Option[];
  statuses: Option[];
  bands: Option[];
  sources: Option[];
  exportLimit: number;
};
export type Channel = {
  type: string;
  title: string;
  audience: string;
  email: boolean;
  push: boolean;
  canChange: boolean;
};
export type MailStatus = {
  canManage: boolean;
  events: Channel[];
  items: {
    id: string;
    title: string;
    to: string;
    reference: string | null;
    status: string;
    at: string;
    canRetry: boolean;
  }[];
  page: number;
  more: boolean;
};
export type Release = {
  id: string;
  platform: "android" | "ios";
  version: string;
  build: number;
  minimumBuild: number;
  notes: string;
  source: string;
  state: "draft" | "published" | "withdrawn";
  publishedAt: string | null;
  actions: Action[];
};
export type Releases = { items: Release[]; add: Action };
export type UpdateCheck = {
  latest: {
    version: string;
    build: number;
    notes: string;
    publishedAt: string;
  } | null;
  available: boolean;
  // True only when an administrator set a minimum build above this one.
  required: boolean;
  // Opens in the browser. Personal and short-lived.
  installUrl: string | null;
};
export type Account = {
  name: string;
  loginId: string;
  email: string | null;
  role: string;
  plants: string[];
  since: string;
  sessions: {
    id: string;
    since: string;
    expiresAt: string;
    current: boolean;
  }[];
  devices: {
    id: string;
    name: string;
    platform: string;
    seenAt: string;
    current: boolean;
  }[];
};

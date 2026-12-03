export const CONSULTANTS = [
  { name: "Prof. Dr. Amit Joshi", short: "Joshi", color: "#0D9488" },
  { name: "Dr. Saurav Dahal", short: "Dahal", color: "#4F46E5" },
  { name: "Dr. Nishchal Rijal", short: "Rijal", color: "#2563EB" },
  { name: "Dr. Chandra Shekhar Lama", short: "Lama", color: "#7C3AED" },
];

export const CONSULTANT_NAMES = CONSULTANTS.map((c) => c.name);
export const SEX_OPTIONS = ["Male", "Female", "Other"];
export const SIDE_OPTIONS = ["Left", "Right", "Both"];
export const ANESTHESIA_OPTIONS = ["GA", "SAB", "IVA", "Regional (Block)"];
export const NPO_OPTIONS = ["MNPO", "5AM", "6AM", "7AM"];
export const GRAFT_OPTIONS = ["Hamstring", "Quadriceps", "BPTB", "Peroneus Longus", "None", "Other (mention)"];
export const CHRONIC_OPTIONS = ["DM", "HTM", "Thyroid", "None", "Any other (mention)"];
export const COVERAGE_OPTIONS = ["Insurance", "Package"];

export function consultantMeta(name) {
  return CONSULTANTS.find((c) => c.name === name) || { name: name || "Unassigned", short: name || "Unassigned", color: "#64748B" };
}

/* ---------- dates (all stored as YYYY-MM-DD, no timezone drift) ---------- */
export function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseISO(iso) {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function todayISO() {
  return toISO(new Date());
}

export function addDays(iso, days) {
  const base = parseISO(iso) || new Date();
  base.setDate(base.getDate() + days);
  return toISO(base);
}

export function startOfWeek(iso) {
  const date = parseISO(iso) || new Date();
  const day = (date.getDay() + 6) % 7; // Monday first
  date.setDate(date.getDate() - day);
  return toISO(date);
}

export function fmtLong(iso) {
  const date = parseISO(iso);
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function fmtShort(iso) {
  const date = parseISO(iso);
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function fmtWeekday(iso) {
  const date = parseISO(iso);
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", { weekday: "short" });
}

export function monthLabel(year, month) {
  return new Date(year, month, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

/** 42 ISO days covering a Monday-first month grid */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset, 12);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return toISO(d);
  });
}

export function weekdayHeaders() {
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
}

/* ---------- case helpers ---------- */
export const CRITICAL_FIELDS = [
  { key: "surgery_date", label: "Date of Surgery" },
  { key: "consultant", label: "Consultant" },
  { key: "procedure", label: "Procedure" },
  { key: "diagnosis", label: "Diagnosis" },
  { key: "contact_number", label: "Contact Number" },
];

export function missingFields(c) {
  return CRITICAL_FIELDS.filter((f) => !c?.[f.key]).map((f) => f.label);
}

export function visibleCases(cases, user) {
  if (!user) return [];
  if (user.role === "admin" || user.can_view_all_cases === true) return cases;
  const mapped = user.mapped_consultant_name;
  if (!mapped) return [];
  return cases.filter((c) => c.consultant === mapped);
}

export function byDate(cases) {
  const map = new Map();
  for (const c of cases) {
    if (!c.surgery_date) continue;
    if (!map.has(c.surgery_date)) map.set(c.surgery_date, []);
    map.get(c.surgery_date).push(c);
  }
  return map;
}

/** ids of cases that look duplicated (same patient + date + procedure) */
export function duplicateIds(cases) {
  const seen = new Map();
  const dupes = new Set();
  for (const c of cases) {
    const key = [c.patient_name, c.surgery_date, c.procedure].map((v) => String(v || "").trim().toLowerCase()).join("|");
    if (!c.patient_name || !c.surgery_date || !c.procedure) continue;
    if (seen.has(key)) {
      dupes.add(c.id);
      dupes.add(seen.get(key));
    } else {
      seen.set(key, c.id);
    }
  }
  return dupes;
}

/** dates where one consultant carries a heavy same-day load */
export function highLoadDates(cases, threshold = 3) {
  const counts = new Map();
  for (const c of cases) {
    if (!c.surgery_date || !c.consultant) continue;
    const key = `${c.surgery_date}|${c.consultant}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const heavy = new Map();
  for (const [key, count] of counts) {
    if (count >= threshold) heavy.set(key.split("|")[0], count);
  }
  return heavy;
}

export function caseLabel(c) {
  return c?.patient_name || "Unnamed patient";
}

export function searchMatches(c, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  return [
    c.patient_name,
    c.diagnosis,
    c.procedure,
    c.implant,
    c.contact_number,
    c.referral_application,
    c.package_type,
    c.consultant,
    c.surgery_date,
  ]
    .filter(Boolean)
    .some((v) => String(v).toLowerCase().includes(q));
}

export function chronicSummary(c) {
  const list = Array.isArray(c?.chronic_diseases) ? [...c.chronic_diseases] : [];
  if (list.includes("Any other (mention)") && c.chronic_disease_other) {
    return list.map((v) => (v === "Any other (mention)" ? c.chronic_disease_other : v)).join(", ");
  }
  return list.join(", ");
}

export function graftSummary(c) {
  const list = Array.isArray(c?.graft_harvest) ? [...c.graft_harvest] : [];
  if (list.includes("Other (mention)") && c.graft_other) {
    return list.map((v) => (v === "Other (mention)" ? c.graft_other : v)).join(", ");
  }
  return list.join(", ");
}
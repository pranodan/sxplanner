export const CONSULTANTS = [
  { name: "Prof. Dr. Amit Joshi", short: "Joshi", color: "#0D9488" },
  { name: "Dr. Saurav Dahal", short: "Dahal", color: "#4F46E5" },
  { name: "Dr. Nishchal Rijal", short: "Rijal", color: "#2563EB" },
  { name: "Dr. Chandra Shekhar Lama", short: "Lama", color: "#7C3AED" },
];

export const CONSULTANT_NAMES = CONSULTANTS.map((c) => c.name);
export const DEFAULT_DUPLICATE_MATCH_FIELDS = ["patient_name", "surgery_date", "contact_number"];
export const DUPLICATE_FIELD_LABELS = {
  patient_name: "Patient name",
  surgery_date: "Surgery date",
  procedure: "Procedure",
  contact_number: "Contact number",
};
export const SEX_OPTIONS = ["Male", "Female", "Other"];
export const SIDE_OPTIONS = ["Left", "Right", "Both"];
export const ANESTHESIA_OPTIONS = ["GA", "SAB", "IVA", "Regional (Block)"];
export const NPO_OPTIONS = ["MNPO", "5AM", "6AM", "7AM"];
export const GRAFT_OPTIONS = ["Hamstring", "Quadriceps", "BPTB", "Peroneus Longus", "None", "Other (mention)"];
export const CHRONIC_OPTIONS = ["DM", "HTM", "Thyroid", "None", "Any other (mention)"];
export const COVERAGE_OPTIONS = ["Insurance", "Package"];

export function consultantMeta(name, settings) {
  const consultant = CONSULTANTS.find((item) => item.name === name);
  const config = settings?.consultants?.[name];
  if (!consultant) {
    return {
      name: name || "Unassigned",
      short: config?.display_name || name || "Unassigned",
      color: config?.color || "#64748B",
    };
  }
  return {
    ...consultant,
    short: config?.display_name || consultant.short,
    color: config?.color || consultant.color,
  };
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
  return CRITICAL_FIELDS.filter((field) => !c?.[field.key]).map((field) => field.label);
}

export function visibleCases(cases, user, onlyMyCases = false) {
  if (!user) return [];
  const mapped = user.mapped_consultant_name;
  const canViewAll = user.role === "admin" || user.can_view_all_cases === true;
  if (canViewAll && (!onlyMyCases || !mapped)) return cases;
  if (!mapped) return [];
  return cases.filter((c) => String(c.consultant || "").trim().toUpperCase() === String(mapped).trim().toUpperCase());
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

/** ids of cases that match the configured duplicate fields */
export function duplicateIds(cases, settings) {
  const seen = new Map();
  const dupes = new Set();
  const fields = Array.isArray(settings?.duplicate_match_fields) && settings.duplicate_match_fields.length
    ? settings.duplicate_match_fields
    : DEFAULT_DUPLICATE_MATCH_FIELDS;
  for (const c of cases) {
    const values = fields.map((field) => {
      const value = String(c[field] || "").trim().toLowerCase();
      return field === "contact_number" ? value.replace(/\D/g, "") : value;
    });
    if (values.some((value) => !value)) continue;
    const key = values.join("|");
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
export function highLoadDates(cases, threshold) {
  const counts = new Map();
  if (!Number.isInteger(threshold) || threshold <= 0) return new Map();
  for (const c of cases) {
    if (!c.surgery_date || !c.consultant) continue;
    const key = `${c.surgery_date}|${c.consultant}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const heavy = new Map();
  for (const [key, count] of counts) {
    if (count >= threshold) heavy.set(key, count);
  }
  return heavy;
}

export function caseRuleWarnings(candidate, cases, settings) {
  const warnings = [];
  const fields = Array.isArray(settings?.duplicate_match_fields) && settings.duplicate_match_fields.length
    ? settings.duplicate_match_fields
    : DEFAULT_DUPLICATE_MATCH_FIELDS;
  const normalizedValue = (record, field) => {
    const value = String(record[field] || "").trim().toLowerCase();
    return field === "contact_number" ? value.replace(/\D/g, "") : value;
  };
  const hasDuplicateKey = fields.every((field) => normalizedValue(candidate, field));

  if (
    hasDuplicateKey &&
    cases.some((existing) => fields.every((field) => normalizedValue(existing, field) === normalizedValue(candidate, field)))
  ) {
    warnings.push("A case already matches the configured duplicate fields.");
  }

  const limit = settings?.daily_workload_limit;
  if (Number.isInteger(limit) && limit > 0 && candidate.consultant && candidate.surgery_date) {
    const total = cases.filter(
      (item) => item.consultant === candidate.consultant && item.surgery_date === candidate.surgery_date,
    ).length + 1;
    if (total >= limit) {
      warnings.push(`This will bring the consultant's workload to ${total} cases on that day (warning threshold: ${limit}).`);
    }
  }

  return warnings;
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
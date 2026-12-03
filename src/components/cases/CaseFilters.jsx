import { SlidersHorizontal, X } from "lucide-react";
import { ANESTHESIA_OPTIONS, CONSULTANT_NAMES, consultantMeta, COVERAGE_OPTIONS, NPO_OPTIONS, SIDE_OPTIONS } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";

const selectCls =
  "h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-foreground uppercase outline-none focus:border-primary";

export const EMPTY_FILTERS = { q: "", consultant: "", anesthesia: "", side: "", npo: "", coverage: "", from: "", to: "" };

export default function CaseFilters({ filters, onChange, cases, dataSource }) {
  const { settings } = useAppSettings();
  const set = (key, value) => onChange({ ...filters, [key]: value });
  const active = Object.values(filters).some(Boolean);
  const optionsFor = (field, defaults) => dataSource === "akb"
    ? [...new Set([...cases.map((item) => item[field]), ...defaults].filter(Boolean))]
    : defaults;
  const consultants = optionsFor("consultant", CONSULTANT_NAMES);
  const anesthesiaOptions = optionsFor("anesthesia", ANESTHESIA_OPTIONS);
  const sideOptions = optionsFor("side", SIDE_OPTIONS);
  const npoOptions = optionsFor("npo_status", NPO_OPTIONS);

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-card p-3">
      <div className="flex items-center gap-2">
        <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
        <input
          value={filters.q}
          onChange={(e) => set("q", e.target.value)}
          placeholder={dataSource === "akb" ? "Search patient, diagnosis, procedure, contact…" : "Search patient, diagnosis, procedure, implant, contact…"}
          className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-[13px] uppercase outline-none focus:border-primary"
        />
        {active ? (
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-secondary px-3 text-[11px] font-semibold text-secondary-foreground"
          >
            <X className="h-3 w-3" /> Clear
          </button>
        ) : null}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <select className={selectCls} value={filters.consultant} onChange={(e) => set("consultant", e.target.value)}>
          <option value="">All consultants</option>
          {consultants.map((n) => (
            <option key={n} value={n}>
              {consultantMeta(n, settings).short}
            </option>
          ))}
        </select>
        <select className={selectCls} value={filters.anesthesia} onChange={(e) => set("anesthesia", e.target.value)}>
          <option value="">All anaesthesia</option>
          {anesthesiaOptions.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <select className={selectCls} value={filters.side} onChange={(e) => set("side", e.target.value)}>
          <option value="">Any side</option>
          {sideOptions.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <select className={selectCls} value={filters.npo} onChange={(e) => set("npo", e.target.value)}>
          <option value="">Any NPO</option>
          {npoOptions.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        {dataSource === "kist" ? (
          <select className={selectCls} value={filters.coverage} onChange={(e) => set("coverage", e.target.value)}>
            <option value="">Any coverage</option>
            {COVERAGE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        ) : null}
        <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-1">
          <input type="date" className={selectCls} value={filters.from} onChange={(e) => set("from", e.target.value)} aria-label="From date" />
          <input type="date" className={selectCls} value={filters.to} onChange={(e) => set("to", e.target.value)} aria-label="To date" />
        </div>
      </div>
    </div>
  );
}

export function applyFilters(cases, filters, matches) {
  return cases.filter((c) => {
    if (!matches(c, filters.q)) return false;
    if (filters.consultant && c.consultant !== filters.consultant) return false;
    if (filters.anesthesia && c.anesthesia !== filters.anesthesia) return false;
    if (filters.side && c.side !== filters.side) return false;
    if (filters.npo && c.npo_status !== filters.npo) return false;
    if (filters.coverage && c.financial_coverage !== filters.coverage) return false;
    if (filters.from && (!c.surgery_date || c.surgery_date < filters.from)) return false;
    if (filters.to && (!c.surgery_date || c.surgery_date > filters.to)) return false;
    return true;
  });
}
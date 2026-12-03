import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, FileSpreadsheet, FileText, Plus } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useAppSettings } from "@/lib/appSettings";
import { useClinical } from "@/lib/useClinical";
import { duplicateIds, searchMatches, visibleCases } from "@/lib/clinical";
import { downloadCSV, downloadPDF } from "@/lib/export";
import CaseFilters, { EMPTY_FILTERS, applyFilters } from "@/components/cases/CaseFilters";
import CaseCard from "@/components/cases/CaseCard";

export const Route = createFileRoute("/_authed/cases/")({
  component: CasesPage,
});

function CasesPage() {
  const { user, onlyMyCases } = useAuth();
  const { settings } = useAppSettings();
  const { cases: allCases, loading, dataSource } = useClinical();
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  useEffect(() => setFilters(EMPTY_FILTERS), [dataSource]);
  const cases = useMemo(() => visibleCases(allCases, user, onlyMyCases), [allCases, onlyMyCases, user]);
  const filtered = useMemo(() => applyFilters(cases, filters, searchMatches), [cases, filters]);
  const duplicates = useMemo(() => duplicateIds(cases, settings), [cases, settings]);

  const sorted = useMemo(
    () => [...filtered].sort((a, b) => (b.surgery_date || "").localeCompare(a.surgery_date || "")),
    [filtered]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-[clamp(1.4rem,3.5vw,2rem)] font-bold leading-tight">Case search</h1>
          <p className="text-[11px] text-muted-foreground">
            {loading && cases.length === 0 ? "Syncing…" : `${sorted.length} of ${cases.length} case${cases.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <Link to="/cases/new" className="inline-flex h-10 items-center gap-1 rounded-full bg-primary px-3.5 text-[12px] font-semibold text-white">
          <Plus className="h-3.5 w-3.5" /> New case
        </Link>
      </div>

      <CaseFilters filters={filters} onChange={setFilters} cases={cases} dataSource={dataSource} />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => downloadCSV(sorted, `${dataSource}-cases.csv`, dataSource)}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 text-primary" /> Excel / CSV
        </button>
        <button
          type="button"
          onClick={() => downloadPDF(sorted, `${dataSource === "akb" ? "AKB Center" : "KIST"} Case List`, dataSource)}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold"
        >
          <FileText className="h-3.5 w-3.5 text-primary" /> PDF
        </button>
        <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
          <Download className="h-3 w-3" /> exports the current filter
        </span>
      </div>

      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#E2E8F0] bg-card px-4 py-12 text-center text-xs text-muted-foreground">
          No cases match these filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((c) => (
            <CaseCard key={c.id} caseItem={c} showDate duplicate={duplicates.has(c.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
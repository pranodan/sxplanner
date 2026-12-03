import { Link } from "@tanstack/react-router";
import { CalendarPlus, AlertTriangle } from "lucide-react";
import { consultantMeta, duplicateIds, fmtLong, missingFields } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import CaseCard from "@/components/cases/CaseCard";

export default function DayAgenda({ date, cases }) {
  const { settings } = useAppSettings();
  const duplicates = duplicateIds(cases, settings);

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-heading text-sm font-bold">{settings.agenda_title}</h3>
          <p className="text-[11px] text-muted-foreground">{fmtLong(date)} · {cases.length} case{cases.length === 1 ? "" : "s"}</p>
        </div>
        <Link
          to="/cases/new"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-white"
        >
          <CalendarPlus className="h-3 w-3" /> Add
        </Link>
      </div>

      {cases.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#E2E8F0] px-3 py-6 text-center text-xs text-muted-foreground">
          No cases scheduled for this day.
        </p>
      ) : (
        cases.length > 2 ? (
          <div className="space-y-1">
            {cases.map((caseItem) => (
              <Link
                key={caseItem.id}
                to="/cases/$caseId"
                params={{ caseId: caseItem.id }}
                aria-label={`${caseItem.patient_name || "Unnamed patient"} — ${consultantMeta(caseItem.consultant, settings).short}`}
                className="flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold uppercase text-foreground hover:bg-secondary"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: consultantMeta(caseItem.consultant, settings).color }}
                />
                <span className="truncate">{caseItem.patient_name || "Unnamed patient"}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {cases.map((c) => {
              const missing = missingFields(c);
              return (
                <div key={c.id}>
                  <CaseCard caseItem={c} duplicate={duplicates.has(c.id)} />
                  {missing.length > 0 ? (
                    <p className="mt-1 inline-flex items-center gap-1 pl-1 text-[10px] font-medium text-amber-700">
                      <AlertTriangle className="h-3 w-3" /> Missing: {missing.join(", ")}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
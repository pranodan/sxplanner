import { ChevronLeft, ChevronRight } from "lucide-react";
import { CONSULTANTS, consultantMeta, monthGrid, monthLabel, todayISO, weekdayHeaders } from "@/lib/clinical";
import { useAuth } from "@/lib/AuthContext";
import { useAppSettings } from "@/lib/appSettings";
import { cn } from "@/lib/utils";

export default function MonthMatrix({ year, month, onNavigate, casesByDate, selectedDate, onSelectDate, compact = false }) {
  const { settings } = useAppSettings();
  const { activeDataSource } = useAuth();
  const today = todayISO();
  const days = monthGrid(year, month);
  const inMonth = (iso) => Number(iso.slice(5, 7)) - 1 === month;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-card p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-heading text-base font-bold">{monthLabel(year, month)}</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate(-1)}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate(0)}
            className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground hover:bg-accent hover:text-accent-foreground"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onNavigate(1)}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {weekdayHeaders().map((d) => (
          <span key={d} className="py-1">
            {d.slice(0, compact ? 1 : 3)}
          </span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((iso) => {
          const dayCases = casesByDate.get(iso) || [];
          const isToday = iso === today;
          const isSelected = iso === selectedDate;
          const isPast = iso < today;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              className={cn(
                "relative flex flex-col items-stretch rounded-[10px] border p-1 text-left transition-colors",
                compact ? "min-h-[46px]" : "min-h-[62px] sm:min-h-[86px] sm:p-1.5",
                inMonth(iso) ? "border-[#E2E8F0] bg-white" : "border-transparent bg-transparent",
                isToday && "border-primary/40 bg-[#CCFBF1]/60",
                isSelected && "ring-2 ring-primary ring-offset-1",
                isPast && inMonth(iso) && "bg-[#F8FAFC]"
              )}
            >
              <span className="flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold",
                    inMonth(iso) ? "text-foreground" : "text-muted-foreground/40",
                    isToday && "bg-primary text-white",
                    isPast && inMonth(iso) && !isToday && "text-muted-foreground"
                  )}
                >
                  {Number(iso.slice(8, 10))}
                </span>
                {dayCases.length > 0 ? (
                  <span className="rounded-full bg-[#0F172A] px-1.5 text-[9px] font-bold leading-4 text-white">{dayCases.length}</span>
                ) : null}
              </span>

              <span className="mt-1 flex flex-1 flex-col gap-0.5 overflow-hidden">
                {dayCases.slice(0, compact ? 2 : 2).map((c) => {
                  const meta = consultantMeta(c.consultant, settings);
                  return (
                    <span
                      key={c.id}
                      className="flex items-center gap-1 truncate rounded-[4px] px-1 py-[1px] text-[9px] font-medium"
                      style={{ backgroundColor: `${meta.color}14`, color: meta.color }}
                    >
                      <span className="h-1 w-1 shrink-0 rounded-full" style={{ backgroundColor: meta.color }} />
                      <span className="truncate uppercase">{c.patient_name || meta.short}</span>
                    </span>
                  );
                })}
                {dayCases.length > 2 ? (
                  <span className="pl-1 text-[9px] font-semibold text-muted-foreground">+{dayCases.length - 2} more</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#E2E8F0] pt-2.5">
        {(activeDataSource === "akb"
          ? [...new Set([...casesByDate.values()].flat().map((item) => item.consultant).filter(Boolean))]
          : CONSULTANTS.map((consultant) => consultant.name)
        ).map((name) => {
          const meta = consultantMeta(name, settings);
          return (
            <span key={name} className="inline-flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
              {meta.short}
            </span>
          );
        })}
      </div>
    </div>
  );
}
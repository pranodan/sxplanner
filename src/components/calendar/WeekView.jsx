import { consultantMeta, fmtShort, fmtWeekday, startOfWeek, todayISO } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";
import { cn } from "@/lib/utils";

export default function WeekView({ anchor, casesByDate, selectedDate, onSelectDate }) {
  const { settings } = useAppSettings();
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${start}T12:00:00`);
    d.setDate(d.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
  const today = todayISO();

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-card p-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
        {days.map((iso) => {
          const items = casesByDate.get(iso) || [];
          const isToday = iso === today;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              className={cn(
                "flex flex-col rounded-[10px] border p-2 text-left transition-colors sm:min-h-[180px]",
                iso === selectedDate ? "border-primary ring-2 ring-primary/30" : "border-[#E2E8F0]",
                isToday && "bg-[#CCFBF1]/50"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{fmtWeekday(iso)}</span>
                <span className={cn("flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[11px] font-bold", isToday ? "bg-primary text-white" : "text-foreground")}>
                  {Number(iso.slice(8, 10))}
                </span>
              </div>
              <div className="mt-1.5 flex flex-1 flex-col gap-1">
                {items.length === 0 ? <span className="text-[10px] text-muted-foreground/60">No cases</span> : null}
                {items.map((c) => {
                  const meta = consultantMeta(c.consultant, settings);
                  return (
                    <span key={c.id} className="rounded-[5px] px-1.5 py-1 text-[10px] font-medium leading-tight" style={{ backgroundColor: `${meta.color}14`, color: meta.color }}>
                      <span className="block truncate font-semibold uppercase">{c.patient_name}</span>
                      <span className="block truncate opacity-80 uppercase">{c.procedure}</span>
                    </span>
                  );
                })}
              </div>
              <span className="mt-1 text-[9px] font-semibold text-muted-foreground">{fmtShort(iso)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
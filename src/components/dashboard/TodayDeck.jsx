import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Clock, Plus } from "lucide-react";
import { fmtLong, fmtShort, todayISO, addDays } from "@/lib/clinical";
import CaseCard from "@/components/cases/CaseCard";

function StatCard({ label, value, tone = "default", hint }) {
  const tones = {
    default: "bg-card text-foreground",
    primary: "bg-primary text-primary-foreground",
    indigo: "bg-[#4F46E5] text-white",
    amber: "bg-[#F59E0B] text-white",
  };
  return (
    <div className={`rounded-xl border border-[#E2E8F0] p-3 ${tones[tone]}`}>
      <p className={`text-[10px] font-semibold uppercase tracking-wide ${tone === "default" ? "text-muted-foreground" : "text-white/80"}`}>{label}</p>
      <p className="mt-1 font-heading text-2xl font-bold leading-none">{value}</p>
      {hint ? <p className={`mt-1 text-[10px] ${tone === "default" ? "text-muted-foreground" : "text-white/80"}`}>{hint}</p> : null}
    </div>
  );
}

export default function TodayDeck({ cases, stats, duplicateSet }) {
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const todayCases = cases.filter((c) => c.surgery_date === today);
  const tomorrowCases = cases.filter((c) => c.surgery_date === tomorrow);

  const groups = [
    { key: "today", title: "Today", date: today, items: todayCases, tone: "primary" },
    { key: "tomorrow", title: "Tomorrow", date: tomorrow, items: tomorrowCases, tone: "muted" },
  ];

  return (
    <section>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatCard label="Today's cases" value={todayCases.length} tone="primary" hint={fmtLong(today)} />
        <StatCard label="Tomorrow" value={tomorrowCases.length} tone="default" hint={fmtShort(tomorrow)} />
        <StatCard label="Upcoming 7 days" value={stats.upcoming} tone="default" hint="Planned procedures" />
        <StatCard label="Needs attention" value={stats.attention} tone={stats.attention ? "amber" : "default"} hint="Missing data or duplicates" />
      </div>

      <div className="mt-4 space-y-4">
        {groups.map((g) => (
          <div key={g.key}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 font-heading text-[15px] font-bold">
                <Clock className="h-4 w-4 text-primary" />
                {g.title}
                <span className="text-xs font-medium text-muted-foreground">{fmtShort(g.date)}</span>
              </h2>
              <Link to="/calendar" search={{ date: g.date }} className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                Open day <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {g.items.length === 0 ? (
              <div className="flex items-center justify-between rounded-xl border border-dashed border-[#E2E8F0] bg-card px-4 py-5">
                <p className="text-xs text-muted-foreground">No cases planned {g.title.toLowerCase()}.</p>
                <Link
                  to="/cases/new"
                  className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 text-[11px] font-semibold text-accent-foreground"
                >
                  <Plus className="h-3 w-3" /> Add case
                </Link>
              </div>
            ) : (
              <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-3">
                {g.items.map((c) => (
                  <CaseCard
                    key={c.id}
                    caseItem={c}
                    duplicate={duplicateSet?.has(c.id)}
                    className="w-[85vw] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
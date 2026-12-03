import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, CalendarClock, Users } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useAuth } from "@/lib/AuthContext";
import { useAppSettings } from "@/lib/appSettings";
import { useClinical } from "@/lib/useClinical";
import {
  CONSULTANTS,
  DUPLICATE_FIELD_LABELS,
  addDays,
  consultantMeta,
  duplicateIds,
  highLoadDates,
  missingFields,
  todayISO,
  visibleCases,
} from "@/lib/clinical";

export const Route = createFileRoute("/_authed/analytics")({
  component: AnalyticsPage,
});

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-2xl font-bold leading-none">{value}</p>
      {hint ? <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function AnalyticsPage() {
  const { user, onlyMyCases } = useAuth();
  const { settings } = useAppSettings();
  const { cases: allCases, dataSource } = useClinical();
  const cases = useMemo(() => visibleCases(allCases, user, onlyMyCases), [allCases, onlyMyCases, user]);
  const sourceColor = dataSource === "akb" ? "#EA580C" : "#2563EB";
  const today = todayISO();

  const monthKey = today.slice(0, 7);
  const thisMonth = cases.filter((c) => (c.surgery_date || "").startsWith(monthKey));
  const nextWeek = cases.filter((c) => c.surgery_date >= today && c.surgery_date <= addDays(today, 7));

  const consultantNames = dataSource === "akb"
    ? [...new Set(cases.map((item) => item.consultant).filter(Boolean))]
    : CONSULTANTS.map((consultant) => consultant.name);
  const perConsultant = consultantNames.map((name) => {
    const meta = consultantMeta(name, settings);
    return {
      name: meta.short,
      value: cases.filter((item) => item.consultant === name).length,
      color: meta.color,
    };
  });

  const trend = useMemo(() => {
    const buckets = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date();
      d.setMonth(d.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets.push({
        label: d.toLocaleDateString("en-GB", { month: "short" }),
        value: cases.filter((c) => (c.surgery_date || "").startsWith(key)).length,
      });
    }
    return buckets;
  }, [cases]);

  const duplicates = duplicateIds(cases, settings);
  const heavyDays = highLoadDates(cases, settings.daily_workload_limit);
  const incomplete = cases.filter((c) => missingFields(c).length > 0);

  const anesthesiaLabels = dataSource === "akb"
    ? [...new Set(cases.map((item) => item.anesthesia).filter(Boolean))]
    : ["GA", "SAB", "IVA", "Regional (Block)"];
  const anesthesia = anesthesiaLabels.map((label) => ({
    label,
    value: cases.filter((c) => c.anesthesia === label).length,
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-[clamp(1.4rem,3.5vw,2rem)] font-bold leading-tight">Scheduling analytics</h1>
        <p className="text-[11px] text-muted-foreground">Caseload, conflicts and data quality across your visible cases.</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat label="Total cases" value={cases.length} hint="On your schedule" />
        <Stat label="This month" value={thisMonth.length} hint={new Date().toLocaleDateString("en-GB", { month: "long" })} />
        <Stat label="Next 7 days" value={nextWeek.length} hint="Planned procedures" />
        <Stat label="Needs attention" value={duplicates.size + incomplete.length} hint="Duplicates or missing data" />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
          <h2 className="font-heading text-[13px] font-bold">Monthly caseload</h2>
          <div className="mt-2 h-[170px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="caseload" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={sourceColor} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={sourceColor} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#475569" }} />
                <Tooltip
                  labelFormatter={(value) => String(value).toUpperCase()}
                  formatter={(value, name) => [value, String(name).toUpperCase()]}
                  contentStyle={{ borderRadius: 10, border: "1px solid #E2E8F0", fontSize: 11 }}
                />
                <Area type="monotone" dataKey="value" stroke={sourceColor} strokeWidth={2} fill="url(#caseload)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
          <h2 className="font-heading text-[13px] font-bold">Cases by consultant</h2>
          <div className="mt-2 h-[170px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perConsultant} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
                <XAxis dataKey="name" tickFormatter={(value) => String(value).toUpperCase()} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#475569" }} />
                <Tooltip
                  labelFormatter={(value) => String(value).toUpperCase()}
                  formatter={(value, name) => [value, String(name).toUpperCase()]}
                  contentStyle={{ borderRadius: 10, border: "1px solid #E2E8F0", fontSize: 11 }}
                  cursor={{ fill: "rgba(13,148,136,0.06)" }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={28}>
                  {perConsultant.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="font-heading text-[13px] font-bold">Anaesthesia mix</h2>
        <div className="mt-2 space-y-2">
          {anesthesia.map((a) => {
            const pct = cases.length ? Math.round((a.value / cases.length) * 100) : 0;
            return (
              <div key={a.label}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground uppercase">{a.label}</span>
                  <span className="font-semibold">{a.value}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-[#4F46E5]" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
          <h2 className="flex items-center gap-1.5 font-heading text-[13px] font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> Conflicts & duplicates
          </h2>
          {duplicates.size === 0 && heavyDays.size === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">No duplicate entries or overloaded days detected.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-[12px]">
              {duplicates.size > 0 ? (
                <li className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
                  {duplicates.size} case{duplicates.size === 1 ? "" : "s"} match the configured fields
                  {" "}({settings.duplicate_match_fields.map((field) => DUPLICATE_FIELD_LABELS[field]).join(", ")}) —{" "}
                  <Link to="/cases" className="font-semibold underline">
                    review
                  </Link>
                </li>
              ) : null}
              {Array.from(heavyDays.entries()).map(([key, count]) => {
                const [date, consultantName] = key.split("|");
                return (
                <li key={key} className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800 uppercase">
                  {date}: {consultantMeta(consultantName, settings).short} has {count} cases that day (warning threshold: {settings.daily_workload_limit}) —{" "}
                  <Link to="/calendar" search={{ date }} className="font-semibold underline">
                    open day
                  </Link>
                </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
          <h2 className="flex items-center gap-1.5 font-heading text-[13px] font-bold">
            <CalendarClock className="h-4 w-4 text-primary" /> Missing critical data
          </h2>
          {incomplete.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">Every visible case has its critical fields filled.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {incomplete.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link
                    to="/cases/$caseId"
                    params={{ caseId: c.id }}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 text-[12px] hover:bg-secondary"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold uppercase">{c.patient_name || "Unnamed"}</span>
                      <span className="block truncate text-[10px] text-muted-foreground">Missing: {missingFields(c).join(", ")}</span>
                    </span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-card px-3.5 py-3">
        <Users className="h-4 w-4 text-primary" />
        <p className="text-[11px] text-muted-foreground">
          {user?.role === "admin" || user?.can_view_all_cases ? "Showing every case in the department." : "Showing only your mapped consultant's cases."}
        </p>
      </div>
    </div>
  );
}
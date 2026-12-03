import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Plus, Stethoscope } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useAppSettings } from "@/lib/appSettings";
import { useClinical } from "@/lib/useClinical";
import { addDays, byDate, duplicateIds, fmtLong, missingFields, todayISO, visibleCases } from "@/lib/clinical";
import TodayDeck from "@/components/dashboard/TodayDeck";
import MonthMatrix from "@/components/calendar/MonthMatrix";
import DayAgenda from "@/components/calendar/DayAgenda";
import StatsPanel from "@/components/dashboard/StatsPanel";

export const Route = createFileRoute("/_authed/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Today · KIST Surgical Command" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user, onlyMyCases } = useAuth();
  const { settings } = useAppSettings();
  const { cases: allCases, loading, dataSource } = useClinical();
  const cases = useMemo(() => visibleCases(allCases, user, onlyMyCases), [allCases, onlyMyCases, user]);

  const today = todayISO();
  const [selectedDate, setSelectedDate] = useState(today);
  const initial = new Date();
  const [cursor, setCursor] = useState({ year: initial.getFullYear(), month: initial.getMonth() });

  const casesByDate = useMemo(() => byDate(cases), [cases]);
  const duplicates = useMemo(() => duplicateIds(cases, settings), [cases, settings]);
  const dayCases = casesByDate.get(selectedDate) || [];

  const stats = useMemo(() => {
    const weekEnd = addDays(today, 7);
    return {
      upcoming: cases.filter((c) => c.surgery_date >= today && c.surgery_date <= weekEnd).length,
      attention: cases.filter((c) => duplicates.has(c.id) || missingFields(c).length > 0).length,
    };
  }, [cases, dataSource, duplicates, today]);

  const navigateMonth = (delta) => {
    if (delta === 0) {
      const now = new Date();
      setCursor({ year: now.getFullYear(), month: now.getMonth() });
      setSelectedDate(today);
      return;
    }
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const selectDate = (iso) => setSelectedDate(iso);

  const matrixProps = {
    year: cursor.year,
    month: cursor.month,
    onNavigate: navigateMonth,
    casesByDate,
    selectedDate,
    onSelectDate: selectDate,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
            {dataSource === "akb" ? "AKB Center" : "KIST"} · {fmtLong(today)}
          </p>
          <h1 className="mt-0.5 font-heading text-[clamp(1.5rem,4vw,2.25rem)] font-bold leading-tight">
            Good day{user?.full_name ? `, ${user.full_name.replace(/(Prof\.|Dr\.)\s*/g, "").split(" ")[0]}` : ""}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {loading && cases.length === 0 ? "Syncing your schedule…" : `${cases.length} case${cases.length === 1 ? "" : "s"} on your schedule.`}
          </p>
        </div>
        <Link
          to="/cases/new"
          className="hidden items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/30 md:inline-flex"
        >
          <Plus className="h-4 w-4" /> New surgical entry
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <TodayDeck cases={cases} stats={stats} duplicateSet={duplicates} />
          <div className="hidden sm:block">
            <MonthMatrix {...matrixProps} />
          </div>
          <div className="sm:hidden">
            <MonthMatrix {...matrixProps} compact />
          </div>
          <DayAgenda date={selectedDate} cases={dayCases} />
        </div>

        <div className="space-y-3 lg:col-span-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-primary p-4 text-white">
            <Stethoscope className="h-5 w-5 opacity-80" />
            <p className="mt-2 font-heading text-sm font-bold">Surgical entry</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/80">
              {dataSource === "akb" ? "Create an entry using AKB Center fields." : "Record a new patient case with all 18 clinical fields."}
            </p>
            <Link to="/cases/new" className="mt-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-primary">
              <Plus className="h-3 w-3" /> Start entry
            </Link>
          </div>
          <StatsPanel cases={cases} dataSource={dataSource} />
        </div>
      </div>
    </div>
  );
}
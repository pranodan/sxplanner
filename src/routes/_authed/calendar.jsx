import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, List, Plus } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useClinical } from "@/lib/useClinical";
import { addDays, byDate, fmtLong, fmtShort, monthLabel, startOfWeek, todayISO, visibleCases } from "@/lib/clinical";
import MonthMatrix from "@/components/calendar/MonthMatrix";
import WeekView from "@/components/calendar/WeekView";
import DayAgenda from "@/components/calendar/DayAgenda";
import CaseCard from "@/components/cases/CaseCard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/calendar")({
  component: CalendarPage,
  validateSearch: (search) => ({ date: search.date || undefined, case: search.case || undefined }),
});

const VIEWS = [
  { key: "month", label: "Month" },
  { key: "week", label: "Week" },
  { key: "day", label: "Day" },
  { key: "list", label: "List" },
];

function CalendarPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { cases: allCases, loading } = useClinical();
  const cases = useMemo(() => visibleCases(allCases, user), [allCases, user]);

  const today = todayISO();
  const [anchor, setAnchor] = useState(search.date || today);
  const [view, setView] = useState("month");
  const [cursor, setCursor] = useState(() => {
    const base = new Date(`${search.date || today}T12:00:00`);
    return { year: base.getFullYear(), month: base.getMonth() };
  });

  useEffect(() => {
    if (search.case) navigate({ to: "/cases/$caseId", params: { caseId: search.case }, replace: true });
  }, [search.case, navigate]);

  useEffect(() => {
    if (search.date) {
      setAnchor(search.date);
      const base = new Date(`${search.date}T12:00:00`);
      setCursor({ year: base.getFullYear(), month: base.getMonth() });
    }
  }, [search.date]);

  const casesByDate = useMemo(() => byDate(cases), [cases]);
  const dayCases = casesByDate.get(anchor) || [];

  const upcoming = useMemo(
    () => cases.filter((c) => c.surgery_date && c.surgery_date >= today).sort((a, b) => a.surgery_date.localeCompare(b.surgery_date)),
    [cases, today]
  );

  const selectDate = (iso) => {
    setAnchor(iso);
    if (user?.calendar_click_behavior === "direct_case") {
      const items = casesByDate.get(iso) || [];
      if (items.length === 1) navigate({ to: "/cases/$caseId", params: { caseId: items[0].id } });
    }
  };

  const navigateMonth = (delta) => {
    if (delta === 0) {
      const now = new Date();
      setCursor({ year: now.getFullYear(), month: now.getMonth() });
      setAnchor(today);
      return;
    }
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const shift = (days) => {
    const next = addDays(anchor, days);
    setAnchor(next);
    const base = new Date(`${next}T12:00:00`);
    setCursor({ year: base.getFullYear(), month: base.getMonth() });
  };

  const shiftPeriod = (dir) => {
    if (view === "month") navigateMonth(dir);
    else if (view === "week") shift(dir * 7);
    else shift(dir);
  };

  const periodLabel =
    view === "month"
      ? monthLabel(cursor.year, cursor.month)
      : view === "week"
        ? `${fmtShort(startOfWeek(anchor))} – ${fmtShort(addDays(startOfWeek(anchor), 6))}`
        : fmtLong(anchor);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-[clamp(1.4rem,3.5vw,2rem)] font-bold leading-tight">Surgical calendar</h1>
          <p className="text-[11px] text-muted-foreground">{loading && cases.length === 0 ? "Syncing…" : periodLabel}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => shiftPeriod(-1)} aria-label="Previous" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-muted-foreground">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setAnchor(today);
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
            className="h-10 rounded-full border border-[#E2E8F0] bg-white px-3 text-[12px] font-semibold"
          >
            Today
          </button>
          <button type="button" onClick={() => shiftPeriod(1)} aria-label="Next" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-muted-foreground">
            <ChevronRight className="h-4 w-4" />
          </button>
          <Link to="/cases/new" className="inline-flex h-10 items-center gap-1 rounded-full bg-primary px-3.5 text-[12px] font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Case
          </Link>
        </div>
      </div>

      <div className="inline-flex rounded-full border border-[#E2E8F0] bg-white p-1">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => setView(v.key)}
            className={cn(
              "h-8 rounded-full px-3.5 text-[12px] font-semibold transition-colors",
              view === v.key ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === "month" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <MonthMatrix
              year={cursor.year}
              month={cursor.month}
              onNavigate={navigateMonth}
              casesByDate={casesByDate}
              selectedDate={anchor}
              onSelectDate={selectDate}
            />
          </div>
          <div className="lg:col-span-4">
            <DayAgenda date={anchor} cases={dayCases} />
          </div>
        </div>
      ) : null}

      {view === "week" ? (
        <div className="space-y-4">
          <WeekView anchor={anchor} casesByDate={casesByDate} selectedDate={anchor} onSelectDate={selectDate} />
          <DayAgenda date={anchor} cases={dayCases} />
        </div>
      ) : null}

      {view === "day" ? <DayAgenda date={anchor} cases={dayCases} title="Daily agenda" /> : null}

      {view === "list" ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-card px-3.5 py-2.5">
            <List className="h-4 w-4 text-primary" />
            <p className="text-[12px] font-semibold">{upcoming.length} upcoming case{upcoming.length === 1 ? "" : "s"}</p>
          </div>
          {upcoming.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#E2E8F0] bg-card px-4 py-10 text-center text-xs text-muted-foreground">
              No upcoming cases on your schedule.
            </p>
          ) : (
            <div className="space-y-4">
              {Array.from(new Set(upcoming.map((c) => c.surgery_date))).map((date) => (
                <div key={date}>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{fmtLong(date)}</p>
                  <div className="space-y-2">
                    {upcoming
                      .filter((c) => c.surgery_date === date)
                      .map((c) => (
                        <CaseCard key={c.id} caseItem={c} />
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
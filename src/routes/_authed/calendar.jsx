import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useClinical } from "@/lib/useClinical";
import { addDays, byDate, fmtLong, fmtShort, startOfWeek, todayISO, visibleCases } from "@/lib/clinical";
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
  const { user, onlyMyCases } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { cases: allCases } = useClinical();
  const cases = useMemo(() => visibleCases(allCases, user, onlyMyCases), [allCases, onlyMyCases, user]);

  const today = todayISO();
  const agendaRef = useRef(null);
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
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => agendaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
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
        {view !== "month" ? (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => shiftPeriod(-1)} aria-label="Previous period" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-muted-foreground">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => shiftPeriod(1)} aria-label="Next period" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-muted-foreground">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>

      {view === "month" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div ref={agendaRef} className="order-1 scroll-mt-20 lg:order-2 lg:col-span-4">
            <DayAgenda date={anchor} cases={dayCases} />
          </div>
          <div className="order-2 lg:order-1 lg:col-span-8">
            <MonthMatrix
              year={cursor.year}
              month={cursor.month}
              onNavigate={navigateMonth}
              casesByDate={casesByDate}
              selectedDate={anchor}
              onSelectDate={selectDate}
            />
          </div>
        </div>
      ) : null}

      {view === "week" ? (
        <div className="space-y-4">
          <WeekView anchor={anchor} casesByDate={casesByDate} selectedDate={anchor} onSelectDate={selectDate} />
          <DayAgenda date={anchor} cases={dayCases} />
        </div>
      ) : null}

      {view === "day" ? <DayAgenda date={anchor} cases={dayCases} /> : null}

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
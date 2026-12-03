import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { CONSULTANTS, consultantMeta } from "@/lib/clinical";
import { useAppSettings } from "@/lib/appSettings";

const TOOLTIP_STYLE = {
  borderRadius: 10,
  border: "1px solid #E2E8F0",
  fontSize: 11,
  boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
};

export default function StatsPanel({ cases, dataSource }) {
  const { settings } = useAppSettings();
  const consultantNames = dataSource === "akb"
    ? [...new Set(cases.map((item) => item.consultant).filter(Boolean))]
    : CONSULTANTS.map((consultant) => consultant.name);
  const perConsultant = consultantNames.map((name) => {
    const meta = consultantMeta(name, settings);
    return {
      key: name,
      name: meta.short,
      color: meta.color,
      value: cases.filter((item) => item.consultant === name).length,
    };
  });

  const graftCounts = {};
  for (const c of cases) {
    for (const g of c.graft_harvest || []) {
      const label = g === "Other (mention)" ? c.graft_other || "Other" : g;
      graftCounts[label] = (graftCounts[label] || 0) + 1;
    }
  }
  const grafts = Object.entries(graftCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 4);
  const graftTotal = grafts.reduce((s, g) => s + g.value, 0);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h3 className="font-heading text-[13px] font-bold">Cases by consultant</h3>
        {dataSource === "akb" ? (
          perConsultant.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">No consultant cases to display.</p>
          ) : (
            <div className="mt-2 flex items-center gap-2">
              <div className="h-[132px] w-[45%] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={perConsultant}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={25}
                      outerRadius={55}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {perConsultant.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      labelFormatter={(value) => String(value).toUpperCase()}
                      formatter={(value, name) => [value, String(name).toUpperCase()]}
                      contentStyle={TOOLTIP_STYLE}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="max-h-[128px] min-w-0 flex-1 space-y-1 overflow-y-auto">
                {perConsultant.map((entry) => (
                  <li key={entry.key} className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
                      <span className="truncate uppercase text-muted-foreground">{entry.name}</span>
                    </span>
                    <span className="shrink-0 font-semibold">{entry.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )
        ) : (
          <div className="mt-2 h-[132px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perConsultant} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <XAxis dataKey="name" tickFormatter={(value) => String(value).toUpperCase()} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#475569" }} />
                <Tooltip
                  labelFormatter={(value) => String(value).toUpperCase()}
                  formatter={(value, name) => [value, String(name).toUpperCase()]}
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: "rgba(13,148,136,0.06)" }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={26}>
                  {perConsultant.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h3 className="font-heading text-[13px] font-bold">Graft types</h3>
        {graftTotal === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">No graft data recorded yet.</p>
        ) : (
          <div className="mt-1 flex items-center gap-3">
            <div className="h-[104px] w-[104px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={grafts} dataKey="value" nameKey="name" innerRadius={28} outerRadius={50} paddingAngle={2} stroke="none">
                    {grafts.map((entry, i) => (
                      <Cell key={entry.name} fill={["#0D9488", "#4F46E5", "#2563EB", "#7C3AED"][i % 4]} />
                    ))}
                  </Pie>
                  <Tooltip
                    labelFormatter={(value) => String(value).toUpperCase()}
                    formatter={(value, name) => [value, String(name).toUpperCase()]}
                    contentStyle={TOOLTIP_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="min-w-0 flex-1 space-y-1">
              {grafts.map((g, i) => (
                <li key={g.name} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: ["#0D9488", "#4F46E5", "#2563EB", "#7C3AED"][i % 4] }} />
                    <span className="truncate text-muted-foreground uppercase">{g.name}</span>
                  </span>
                  <span className="font-semibold">{g.value}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {dataSource === "kist" ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
          <h3 className="font-heading text-[13px] font-bold">Financial coverage</h3>
          <div className="mt-2 space-y-2">
            {["Insurance", "Package"].map((label) => {
              const count = cases.filter((c) => c.financial_coverage === label).length;
              const pct = cases.length ? Math.round((count / cases.length) * 100) : 0;
              return (
                <div key={label}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground uppercase">{label}</span>
                    <span className="font-semibold">{count}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ConsultantLegend() {
  const { settings } = useAppSettings();
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1.5">
      {CONSULTANTS.map((c) => {
        const meta = consultantMeta(c.name, settings);
        return (
          <span key={c.name} className="inline-flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
            {meta.short}
          </span>
        );
      })}
    </div>
  );
}
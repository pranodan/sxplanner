import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useSyncStatus } from "@/lib/syncState";
import { useAppSettings } from "@/lib/appSettings";
import { cn } from "@/lib/utils";

const BASE_NAV_ITEMS = [
  { to: "/", label: "Today", exact: true },
  { to: "/calendar", label: "Calendar" },
  { to: "/settings", label: "Settings" },
];

export default function AppShell({ children }) {
  const { user, dataSources, activeDataSource, setActiveDataSource, onlyMyCases, setOnlyMyCases } = useAuth();
  const { settings } = useAppSettings();
  const syncStatus = useSyncStatus();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navItems = [
    ...BASE_NAV_ITEMS,
    ...(settings.show_cases_tab ? [{ to: "/cases", label: "Cases" }] : []),
    ...(settings.show_analytics_tab ? [{ to: "/analytics", label: "Analytics" }] : []),
    ...(user?.role === "admin" ? [{ to: "/admin", label: "Admin" }] : []),
  ];
  const isAkb = activeDataSource === "akb";
  const sourceLabel = isAkb ? "AKB Center" : "KIST";
  const canChooseCaseView = Boolean(
    user?.mapped_consultant_name && (user.role === "admin" || user.can_view_all_cases === true),
  );

  useEffect(() => {
    const pageName =
      pathname === "/"
        ? "Today"
        : pathname.startsWith("/calendar")
          ? "Calendar"
          : pathname.startsWith("/cases")
            ? "Cases"
            : pathname.startsWith("/analytics")
              ? "Analytics"
              : pathname.startsWith("/admin")
                ? "Superadmin"
                : "Settings";
    document.title = `${pageName} · ${isAkb ? sourceLabel : settings.app_name}`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isAkb ? "#F97316" : "#0D9488");
  }, [isAkb, pathname, settings.app_name, sourceLabel]);

  return (
    <div
      data-source-mode={activeDataSource}
      data-app-shell
      className={cn("min-h-screen", isAkb ? "bg-orange-50/70" : "bg-sky-50/70")}
      style={
        user?.background_image_url
          ? {
              backgroundImage: `linear-gradient(${isAkb ? "rgba(255,247,237,0.82)" : "rgba(239,246,255,0.82)"}, ${isAkb ? "rgba(255,247,237,0.82)" : "rgba(239,246,255,0.82)"}), url(${JSON.stringify(user.background_image_url)})`,
              backgroundAttachment: "fixed",
              backgroundPosition: "center",
              backgroundSize: "cover",
            }
          : undefined
      }
    >
      <header className="app-shell-header sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-2 px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-3">
          <div className="flex items-center justify-between gap-3">
            <Link to="/" className="min-w-0 truncate font-heading text-sm font-bold text-foreground">
              {isAkb ? "AKB Center" : settings.app_name}
            </Link>
            <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card/90 p-1" aria-label="Active data workspace">
              {dataSources.includes("kist") && dataSources.includes("akb") ? (
                <>
                  {["kist", "akb"].map((source) => (
                    <button
                      key={source}
                      type="button"
                      aria-pressed={activeDataSource === source}
                      onClick={() => setActiveDataSource(source)}
                      className={cn(
                        "min-h-11 rounded-full px-3 py-2 text-[10px] font-bold uppercase transition-colors sm:min-h-0 sm:py-1",
                        activeDataSource === source ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary",
                      )}
                    >
                      {source === "akb" ? (
                        <>
                          <span className="sm:hidden">AKB</span>
                          <span className="hidden sm:inline">AKB Center</span>
                        </>
                      ) : "KIST"}
                    </button>
                  ))}
                </>
              ) : (
                <span className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">{sourceLabel} workspace</span>
              )}
            </div>
          </div>
          <nav aria-label="Main navigation" className="no-scrollbar -mx-4 flex max-w-full items-center gap-1 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0">
            {navItems.map((item) => {
              const active = item.exact
                ? pathname === item.to
                : pathname === item.to || pathname.startsWith(`${item.to}/`);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "min-h-11 shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:min-h-0 sm:py-1.5",
                    active ? "bg-primary text-white" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            {canChooseCaseView ? (
              <button
                type="button"
                aria-pressed={onlyMyCases}
                aria-label={onlyMyCases ? "Show all cases" : "Show only my cases"}
                onClick={() => setOnlyMyCases(!onlyMyCases)}
                className={cn(
                  "ml-1 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-semibold transition-colors sm:min-h-0 sm:py-1.5",
                  onlyMyCases
                    ? "border-primary bg-primary text-white"
                    : "border-[#E2E8F0] bg-white text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                {onlyMyCases ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {onlyMyCases ? "My cases" : "All cases"}
              </button>
            ) : null}
          </nav>
        </div>
      </header>
      <main className="app-shell-main mx-auto max-w-[1400px] px-4 py-5 sm:py-6">
        {syncStatus.error ? (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          >
            <div>
              <p className="font-semibold">Case data could not be synced.</p>
              <p className="mt-1 break-words text-xs">{syncStatus.error}</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="shrink-0 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold hover:bg-amber-200"
            >
              Reload to retry
            </button>
          </div>
        ) : null}
        {children}
      </main>
    </div>
  );
}

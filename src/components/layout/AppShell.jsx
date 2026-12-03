import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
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
  const { user } = useAuth();
  const { settings } = useAppSettings();
  const syncStatus = useSyncStatus();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navItems = [
    ...BASE_NAV_ITEMS,
    ...(settings.show_cases_tab ? [{ to: "/cases", label: "Cases" }] : []),
    ...(settings.show_analytics_tab ? [{ to: "/analytics", label: "Analytics" }] : []),
    ...(user?.role === "admin" ? [{ to: "/admin", label: "Admin" }] : []),
  ];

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
    document.title = `${pageName} · ${settings.app_name}`;
  }, [pathname, settings.app_name]);

  return (
    <div
      className="min-h-screen bg-[#F8FAFC]"
      style={
        user?.background_image_url
          ? {
              backgroundImage: `linear-gradient(rgba(248,250,252,0.82), rgba(248,250,252,0.82)), url(${JSON.stringify(user.background_image_url)})`,
              backgroundAttachment: "fixed",
              backgroundPosition: "center",
              backgroundSize: "cover",
            }
          : undefined
      }
    >
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="shrink-0 font-heading text-sm font-bold text-foreground">
            {settings.app_name}
          </Link>
          <nav aria-label="Main navigation" className="flex items-center gap-1 overflow-x-auto">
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
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    active ? "bg-primary text-white" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-4 py-5 sm:py-6">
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

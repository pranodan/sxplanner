import { Link, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { useSyncStatus } from "@/lib/syncState";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "Today", exact: true },
  { to: "/calendar", label: "Calendar" },
  { to: "/cases", label: "Cases" },
  { to: "/analytics", label: "Analytics" },
  { to: "/settings", label: "Settings" },
];

export default function AppShell({ children }) {
  const { user } = useAuth();
  const syncStatus = useSyncStatus();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navItems = user?.role === "admin" ? [...NAV_ITEMS, { to: "/admin", label: "Admin" }] : NAV_ITEMS;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="shrink-0 font-heading text-sm font-bold text-foreground">
            KIST Surgical Command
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

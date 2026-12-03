import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/admin")({
  component: AdminLayout,
});

const TABS = [
  { to: "/admin", label: "Team access", exact: true },
  { to: "/admin/template", label: "Print template" },
  { to: "/admin/settings", label: "App settings" },
];

function AdminLayout() {
  const { user } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (user && user.role !== "admin") {
    return (
      <div className="py-16 text-center">
        <ShieldCheck className="mx-auto h-6 w-6 text-muted-foreground" />
        <p className="mt-2 text-sm font-semibold">Superadmin only</p>
        <p className="mt-1 text-xs text-muted-foreground">Ask a superadmin to grant you access.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="font-heading text-[clamp(1.4rem,3.5vw,2rem)] font-bold leading-tight">Superadmin</h1>
        <p className="text-[11px] text-muted-foreground">Manage team access, app-wide settings and printed reports.</p>
      </div>

      <div className="inline-flex rounded-full border border-[#E2E8F0] bg-white p-1">
        {TABS.map((tab) => {
          const active = tab.exact ? pathname === tab.to : pathname.startsWith(tab.to);
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                "h-8 rounded-full px-3.5 text-[12px] font-semibold transition-colors",
                active ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      <Outlet />
    </div>
  );
}
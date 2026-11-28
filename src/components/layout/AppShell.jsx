import { useEffect, useState } from "react";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { NAV_GROUPS, jobRole } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { LogOut, Menu, X } from "lucide-react";
import BrandLockup from "@/components/BrandLockup";

function NavList({ pathname, onNavigate }) {
  return (
    <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 pb-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/30">
            {group.label}
          </p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const active =
                item.to === "/" ? pathname === "/" : pathname === item.to || pathname.startsWith(`${item.to}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors",
                    active ? "bg-white/[0.09] text-white" : "text-white/55 hover:bg-white/[0.05] hover:text-white",
                  )}
                >
                  {active ? (
                    <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-brand-blue" />
                  ) : null}
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active ? "text-white" : "text-white/35 group-hover:text-white/70",
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function UserBlock({ user, onLogout }) {
  const initials = (user?.full_name || user?.email || "U")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="shrink-0 border-t border-white/10 px-3 py-3">
      <div className="flex items-center gap-3 rounded-lg px-2 py-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold text-white">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-semibold text-white">{user?.full_name || "Team member"}</p>
          <p className="truncate text-[10px] uppercase tracking-wide text-white/40">{jobRole(user)}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          title="Sign out"
          aria-label="Sign out"
          className="rounded-md p-2 text-white/40 transition-colors hover:bg-white/10 hover:text-rose-300"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[17rem] flex-col bg-brand min-[900px]:flex">
        <div className="pointer-events-none absolute inset-0 bg-grid-navy opacity-70" aria-hidden="true" />
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="px-5 py-5">
            <BrandLockup inverted />
          </div>
          <NavList pathname={pathname} />
          <UserBlock user={user} onLogout={() => logout()} />
        </div>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-50 min-[900px]:hidden">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-[84%] max-w-xs flex-col bg-brand shadow-2xl">
            <div className="pointer-events-none absolute inset-0 bg-grid-navy opacity-70" aria-hidden="true" />
            <div className="relative flex h-full min-h-0 flex-col">
              <div className="flex items-start justify-between gap-2 py-4 pl-5 pr-3">
                <BrandLockup inverted />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <NavList pathname={pathname} onNavigate={() => setOpen(false)} />
              <UserBlock user={user} onLogout={() => logout()} />
            </div>
          </aside>
        </div>
      ) : null}

      <div className="min-[900px]:pl-[17rem]">
        <header className="safe-top sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 py-2.5 backdrop-blur-md sm:px-6 min-[900px]:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-sm active:scale-[0.97]"
          >
            <Menu className="h-5 w-5" />
            <span className="text-[13px] font-semibold">Menu</span>
          </button>
          <Link to="/" className="min-w-0 flex-1">
            <BrandLockup showTagline={false} />
          </Link>
        </header>

        <main className="safe-bottom mx-auto w-full max-w-[1400px] px-4 pb-10 pt-5 sm:px-6 sm:pt-6 lg:px-10 lg:pt-9">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
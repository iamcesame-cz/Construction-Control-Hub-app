import { Check, Lock } from "lucide-react";
import BrandLockup from "@/components/BrandLockup";

const FEATURES = [
  "Project monitoring, procurement and finance in one record",
  "Requests routed through a controlled approval trail",
  "Independent internal audit with tamper-evident logging",
];

// Split screen shared by every auth page: navy brand panel on the left, form on the right.
// It sets its own light surfaces so it stays readable under any theme.
export function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="grid min-h-dvh bg-white text-slate-900 lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand px-12 py-11 lg:flex xl:px-16 xl:py-14">
        <div className="pointer-events-none absolute inset-0 bg-grid-navy opacity-70" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -left-24 top-1/3 h-[420px] w-[420px] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, hsl(210 100% 45% / 0.35), transparent 70%)" }}
          aria-hidden="true"
        />

        <div className="relative">
          <BrandLockup inverted size="lg" />
        </div>

        <div className="relative max-w-lg">
          <h2 className="text-[30px] font-bold leading-[1.18] tracking-[-0.03em] text-white xl:text-[38px]">
            One controlled workspace for construction operations.
          </h2>
          <p className="mt-4 text-[14.5px] leading-relaxed text-white/55 xl:text-[15px]">
            Replace scattered chat threads and manual logs with structured project records, routed approvals,
            monitored budgets, and an independent internal audit trail.
          </p>
          <ul className="mt-8 space-y-3.5">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-3 text-[13.5px] leading-relaxed text-white/75">
                <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <Check className="h-3 w-3 text-white" strokeWidth={3} />
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/35" aria-hidden="true" />
          <p className="text-[11.5px] leading-relaxed text-white/40">
            Authorised personnel only. Access is role-based and enforced by the database. Every critical action is
            recorded in the audit trail.
          </p>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col bg-white">
        <div className="border-b border-slate-100 px-5 py-3.5 lg:hidden">
          <BrandLockup showTagline={false} />
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-9 sm:px-8 sm:py-12">
          <div className="w-full max-w-[400px]">
            <div className="mb-6 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                {Icon ? <Icon className="h-3 w-3" aria-hidden="true" /> : <Lock className="h-3 w-3" aria-hidden="true" />}
                Secure access
              </span>
              <span className="inline-flex items-center rounded-full bg-brand-blue-soft px-2.5 py-1 text-[11px] font-semibold text-brand-blue">
                Role-based workspace
              </span>
            </div>

            <h1 className="text-[26px] font-bold tracking-[-0.03em] text-slate-900 sm:text-[30px]">{title}</h1>
            {subtitle ? <p className="mt-2 text-sm leading-relaxed text-slate-500">{subtitle}</p> : null}

            <div className="mt-7 text-slate-900">{children}</div>
          </div>
        </div>

        {footer ? (
          <div className="safe-bottom border-t border-slate-100 px-5 py-4 text-center text-sm text-slate-500">
            {footer}
          </div>
        ) : null}
      </main>
    </div>
  );
}
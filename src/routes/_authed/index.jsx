import { createFileRoute, Link } from "@tanstack/react-router";
import { Wallet, ClipboardCheck, AlertTriangle, TrendingUp, ArrowUpRight, Clock, FolderKanban } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";
import ClearDataButton from "@/components/ClearDataButton";
import { useRecords } from "@/lib/useRecords";
import { useAuth } from "@/lib/AuthContext";
import { peso, shortPeso, relativeTime, formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authed/")({ component: Dashboard });

function Panel({ title, action, children, className = "" }) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm ${className}`}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-slate-500">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const { data: projects = [] } = useRecords("Project");
  const { data: requests = [] } = useRecords("Request");
  const { data: findings = [] } = useRecords("AuditFinding");
  const { data: actions = [] } = useRecords("CorrectiveAction");
  const { data: expenses = [] } = useRecords("Expense");
  const { data: orders = [] } = useRecords("PurchaseOrder");

  const activeProjects = projects.filter((p) => p.status === "active");
  const totalBudget = projects.reduce((s, p) => s + (Number(p.budget) || 0), 0);
  const totalSpent = projects.reduce((s, p) => s + (Number(p.spent) || 0), 0);
  const utilisation = totalBudget ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const pending = requests.filter((r) => r.status === "submitted");
  const openFindings = findings.filter((f) => ["open", "in_progress"].includes(f.status));
  const overdueActions = actions.filter(
    (a) => !["completed", "verified"].includes(a.status) && a.due_date && new Date(a.due_date) < new Date(),
  );
  const committed = orders
    .filter((o) => !["cancelled", "received"].includes(o.status))
    .reduce((s, o) => s + (Number(o.total_amount) || 0), 0);

  const activity = [
    ...requests.slice(0, 6).map((r) => ({
      id: `r-${r.id}`,
      actor: r.requested_by_name || "Requester",
      text: `filed ${r.title} — ${peso(r.amount)}`,
      date: r.created_date,
    })),
    ...findings.slice(0, 4).map((f) => ({
      id: `f-${f.id}`,
      actor: "Internal Audit",
      text: `raised ${f.code || "a finding"} — ${f.title}`,
      date: f.created_date,
    })),
    ...expenses.slice(0, 3).map((e) => ({
      id: `e-${e.id}`,
      actor: e.recorded_by || "Finance",
      text: `recorded ${e.description} — ${peso(e.amount)}`,
      date: e.created_date,
    })),
  ]
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 6);

  return (
    <>
      <PageHeader
        eyebrow="Management Overview"
        title={`Good day${user?.full_name ? `, ${user.full_name.split(" ")[0]}` : ""}`}
        description="Live operating picture of projects, spending, approvals and internal controls across the company."
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">
          <Clock className="h-3.5 w-3.5" /> {formatDateTime(new Date())}
        </span>
        <ClearDataButton
          tables={[
            "approval_action", "audit_engagement", "audit_finding", "audit_log", "channel",
            "corrective_action", "document", "equipment", "expense", "inventory_item",
            "message", "project", "purchase_order", "request", "risk_item", "supplier", "user",
          ]}
          label="all"
        />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Active Projects" value={String(activeProjects.length)} hint={`${peso(totalBudget)} contract value`} tone="slate" icon={FolderKanban} />
        <StatCard label="Budget Utilised" value={`${utilisation}%`} hint={`${shortPeso(totalSpent)} of ${shortPeso(totalBudget)}`} tone="white" icon={TrendingUp} />
        <StatCard label="Pending Approvals" value={String(pending.length)} hint={pending.length ? "Awaiting your decision" : "Queue clear"} tone="amber" icon={ClipboardCheck} />
        <StatCard label="Open Audit Findings" value={String(openFindings.length)} hint={`${overdueActions.length} overdue actions`} tone="rose" icon={AlertTriangle} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Project budget utilisation" className="lg:col-span-2">
          {projects.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No projects registered yet.</p>
          ) : (
            <div className="space-y-4">
              {projects.slice(0, 5).map((p) => {
                const pct = p.budget ? Math.min(100, Math.round((p.spent / p.budget) * 100)) : 0;
                return (
                  <Link key={p.id} to="/projects/$projectId" params={{ projectId: p.id }} className="block">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{p.name}</p>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{p.code || "—"}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="num text-sm font-semibold text-slate-900">{shortPeso(p.spent)}</p>
                        <p className="num text-[11px] text-slate-400">of {shortPeso(p.budget)}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${pct > 85 ? "bg-rose-500" : pct > 65 ? "bg-amber-500" : "bg-brand"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="num w-9 shrink-0 text-right text-[11px] font-semibold text-slate-500">{pct}%</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel
          title="Approval queue"
          action={
            <Link to="/requests" className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-blue">
              View all <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        >
          {pending.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No requests awaiting approval.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pending.slice(0, 4).map((r) => (
                <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                  <Link to="/requests/$requestId" params={{ requestId: r.id }}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-semibold leading-snug text-slate-800">{r.title}</p>
                      <StatusBadge value={r.priority} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate">{r.requested_by_name || "—"}</span>
                      <span className="num font-semibold text-slate-700">{peso(r.amount)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel
          title="Open audit findings"
          action={
            <Link to="/audit/findings" className="text-[11px] font-semibold text-brand-blue">
              Register
            </Link>
          }
        >
          {openFindings.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No open findings. Controls are operating as designed.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {openFindings.slice(0, 4).map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{f.code || f.area || "Finding"}</p>
                    <p className="truncate text-[13px] font-medium text-slate-800">{f.title}</p>
                  </div>
                  <StatusBadge value={f.severity} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent activity">
          {activity.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">Activity appears as requests, expenses and findings are recorded.</p>
          ) : (
            <ol className="relative space-y-4 border-l border-slate-200 pl-4">
              {activity.map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-brand-blue ring-4 ring-white" />
                  <p className="text-[13px] leading-snug text-slate-700">
                    <span className="font-semibold text-slate-900">{a.actor}</span> {a.text}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{relativeTime(a.date)}</p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Expenses recorded", value: peso(expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0)), icon: Wallet, note: `${expenses.length} entries in the register` },
          { label: "Procurement committed", value: shortPeso(committed), icon: ClipboardCheck, note: `${orders.filter((o) => !["cancelled", "received"].includes(o.status)).length} open purchase orders` },
          { label: "Overdue corrective actions", value: String(overdueActions.length), icon: AlertTriangle, note: overdueActions.length ? "Escalated to management" : "All within due date" },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{s.label}</p>
                <p className="num mt-1 text-lg font-bold text-slate-900">{s.value}</p>
                <p className="text-[11px] text-slate-500">{s.note}</p>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
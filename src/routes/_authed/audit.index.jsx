import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ClipboardList, ShieldCheck, ListChecks, ArrowUpRight, Gauge } from "lucide-react";
import { useRecords } from "@/lib/useRecords";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import Panel from "@/components/Panel";
import StatCard from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";
import RiskExposureChart from "@/components/audit/RiskExposureChart";

export const Route = createFileRoute("/_authed/audit/")({ component: AuditCenter });

function AuditCenter() {
  const { data: engagements = [] } = useRecords("AuditEngagement");
  const { data: findings = [] } = useRecords("AuditFinding");
  const { data: actions = [] } = useRecords("CorrectiveAction");
  const { data: risks = [] } = useRecords("RiskItem");

  const openFindings = findings.filter((f) => ["open", "in_progress"].includes(f.status));
  const overdue = actions.filter(
    (a) => !["completed", "verified"].includes(a.status) && a.due_date && new Date(a.due_date) < new Date(),
  );
  const activeEngagements = engagements.filter((e) => ["fieldwork", "reporting"].includes(e.status));
  const avgProgress = engagements.length
    ? Math.round(engagements.reduce((s, e) => s + (Number(e.checklist_progress) || 0), 0) / engagements.length)
    : 0;

  return (
    <>
      <PageHeader
        eyebrow="Internal Audit"
        title="Audit control center"
        description="Independent assurance over construction operations, finance and internal controls."
      >
        <Link
          to="/audit/engagements"
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-soft"
        >
          <ClipboardList className="h-3.5 w-3.5" /> Open engagements
        </Link>
        <ClearDataButton tables={["audit_engagement", "audit_finding", "corrective_action", "risk_item"]} label="audit" />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Active engagements" value={activeEngagements.length} hint={`${engagements.length} in annual plan`} tone="slate" icon={ShieldCheck} />
        <StatCard label="Open findings" value={openFindings.length} hint={`${findings.filter((f) => f.severity === "high" || f.severity === "critical").length} high / critical`} tone="rose" icon={AlertTriangle} />
        <StatCard label="Corrective actions" value={actions.filter((a) => !["completed", "verified"].includes(a.status)).length} hint={`${overdue.length} overdue`} tone="amber" icon={ListChecks} />
        <StatCard label="Plan completion" value={`${avgProgress}%`} hint="Average checklist progress" tone="white" icon={Gauge} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Findings by severity" className="lg:col-span-1">
          <ul className="space-y-3">
            {["critical", "high", "medium", "low"].map((sev) => {
              const count = findings.filter((f) => f.severity === sev && ["open", "in_progress"].includes(f.status)).length;
              const pct = openFindings.length ? (count / openFindings.length) * 100 : 0;
              const bar = { critical: "bg-rose-700", high: "bg-rose-500", medium: "bg-amber-500", low: "bg-emerald-500" }[sev];
              return (
                <li key={sev}>
                  <div className="flex justify-between text-[12px]">
                    <span className="capitalize text-slate-600">{sev}</span>
                    <span className="num font-semibold text-slate-800">{count}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <Link to="/audit/findings" className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-blue">
            Findings register <ArrowUpRight className="h-3 w-3" />
          </Link>
        </Panel>

        <Panel title="Risk register by exposure" className="lg:col-span-2">
          {risks.length === 0 ? (
            <p className="text-xs text-slate-400">No risks recorded yet. Score a risk in the register to see the split.</p>
          ) : (
            <RiskExposureChart risks={risks} />
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel
          title="Engagements in progress"
          action={
            <Link to="/audit/engagements" className="text-[11px] font-semibold text-brand-blue">
              View all
            </Link>
          }
        >
          {activeEngagements.length === 0 ? (
            <p className="text-xs text-slate-400">No active fieldwork. Start an engagement from the annual plan.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeEngagements.map((e) => (
                <li key={e.id}>
                  <Link to="/audit/engagements/$engagementId" params={{ engagementId: e.id }} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-900">{e.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {e.audit_area} · {e.lead_auditor || "Unassigned"} · due {formatDate(e.end_date)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="num text-[11px] font-semibold text-slate-500">{e.checklist_progress || 0}%</span>
                      <StatusBadge value={e.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Overdue corrective actions"
          action={
            <Link to="/audit/actions" className="text-[11px] font-semibold text-brand-blue">
              Track actions
            </Link>
          }
        >
          {overdue.length === 0 ? (
            <p className="text-xs text-slate-400">No overdue actions. Management responses are current.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {overdue.slice(0, 5).map((a) => (
                <li key={a.id} className="py-3 first:pt-0">
                  <p className="text-[13px] font-semibold text-slate-900">{a.action}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {a.owner || "Unassigned"} · due {formatDate(a.due_date)} · {a.finding_title || "Linked finding"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
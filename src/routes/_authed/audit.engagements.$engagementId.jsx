const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, FileWarning } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { logAction } from "@/lib/auditLog";
import { canAudit, isAdmin } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import StatusBadge from "@/components/StatusBadge";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/audit/engagements/$engagementId")({
  component: EngagementDetail,
});

function EngagementDetail() {
  const { engagementId } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [findingOpen, setFindingOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: engagement, isLoading } = useQuery({
    queryKey: ["AuditEngagement", engagementId],
    queryFn: () => db.entities.AuditEngagement.get(engagementId),
  });
  const { data: findings = [] } = useRecords("AuditFinding", { engagement_id: engagementId });
  const { data: actions = [] } = useRecords("CorrectiveAction");

  if (isLoading) return <p className="py-16 text-center text-sm text-slate-400">Loading engagement…</p>;
  if (!engagement) return <p className="py-16 text-center text-sm text-slate-400">Engagement not found.</p>;

  const canEdit = canAudit(user) || isAdmin(user);
  const linkedActions = actions.filter((a) => findings.some((f) => f.id === a.finding_id));

  const addFinding = async (values) => {
    setSaving(true);
    const created = await db.entities.AuditFinding.create({
      ...values,
      engagement_id: engagementId,
      engagement_title: engagement.title,
      code: values.code || `AF-${new Date().getFullYear()}-${String(findings.length + 15).padStart(3, "0")}`,
      status: "open",
    });
    await logAction({
      user,
      action: "Raised audit finding",
      module: "Internal Audit",
      entityType: "AuditFinding",
      entityId: created.id,
      detail: `${created.code} — ${created.title} (${created.severity})`,
    });
    setSaving(false);
    setFindingOpen(false);
    qc.invalidateQueries({ queryKey: ["AuditFinding"] });
  };

  const saveProgress = async (values) => {
    setSaving(true);
    await db.entities.AuditEngagement.update(engagementId, {
      checklist_progress: Number(values.checklist_progress),
      status: values.status,
    });
    await logAction({
      user,
      action: "Updated engagement progress",
      module: "Internal Audit",
      entityType: "AuditEngagement",
      entityId: engagementId,
      detail: `${engagement.title} — ${values.checklist_progress}% (${values.status})`,
    });
    setSaving(false);
    setProgressOpen(false);
    qc.invalidateQueries({ queryKey: ["AuditEngagement"] });
  };

  return (
    <>
      <Link to="/audit/engagements" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-3.5 w-3.5" /> All engagements
      </Link>

      <PageHeader eyebrow={`${engagement.audit_area || "Audit"} · ${engagement.year || ""}`} title={engagement.title}>
        <StatusBadge value={engagement.risk_rating} className="text-[11px]" />
        <StatusBadge value={engagement.status} className="text-[11px]" />
        {canEdit ? (
          <Button variant="outline" onClick={() => setProgressOpen(true)}>
            Update progress
          </Button>
        ) : null}
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Panel title="Objectives & scope">
            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Objectives</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{engagement.objectives || "Not documented yet."}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Scope</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{engagement.scope || "Not documented yet."}</p>
              </div>
            </div>
          </Panel>

          <Panel
            title={`Findings (${findings.length})`}
            action={
              canEdit ? (
                <Button size="sm" variant="outline" onClick={() => setFindingOpen(true)}>
                  <Plus className="mr-1 h-3.5 w-3.5" /> Raise finding
                </Button>
              ) : null
            }
            bodyClassName="p-0"
          >
            {findings.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-10 text-center">
                <FileWarning className="mb-2 h-6 w-6 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">No findings raised</p>
                <p className="text-xs text-slate-400">Document exceptions as evidence is gathered.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {findings.map((f) => (
                  <li key={f.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        <span className="mr-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">{f.code}</span>
                        {f.title}
                      </p>
                      <div className="flex items-center gap-2">
                        <StatusBadge value={f.severity} />
                        <StatusBadge value={f.status} />
                      </div>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{f.description}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Owner {f.owner || "—"} · due {formatDate(f.due_date)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Engagement status">
            <p className="num text-3xl font-bold text-slate-900">{engagement.checklist_progress || 0}%</p>
            <p className="text-xs text-slate-500">Working paper checklist complete</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-amber-500" style={{ width: `${engagement.checklist_progress || 0}%` }} />
            </div>
            <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
              {[
                ["Lead auditor", engagement.lead_auditor || "—"],
                ["Audit type", engagement.type || "—"],
                ["Fieldwork start", formatDate(engagement.start_date)],
                ["Target completion", formatDate(engagement.end_date)],
                ["Reference", engagement.code || "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-xs text-slate-400">{k}</dt>
                  <dd className="text-right text-xs font-semibold capitalize text-slate-800">{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel title={`Corrective actions (${linkedActions.length})`}>
            {linkedActions.length === 0 ? (
              <p className="text-xs text-slate-400">No corrective actions linked to this engagement's findings.</p>
            ) : (
              <ul className="space-y-3">
                {linkedActions.map((a) => (
                  <li key={a.id} className="rounded-lg bg-slate-50 p-3">
                    <p className="text-[12px] font-semibold text-slate-800">{a.action}</p>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">{a.owner || "Unassigned"} · {formatDate(a.due_date)}</span>
                      <StatusBadge value={a.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/audit/actions" className="mt-3 inline-block text-[11px] font-semibold text-brand-blue">
              Track all actions
            </Link>
          </Panel>
        </div>
      </div>

      <FormDialog
        open={findingOpen}
        onOpenChange={setFindingOpen}
        title="Raise audit finding"
        description="Record the condition, root cause and recommendation. Management response follows separately."
        fields={[
          { name: "title", label: "Finding title", required: true, span: 2 },
          { name: "code", label: "Finding code", placeholder: "AF-2026-001" },
          { name: "area", label: "Process / area" },
          { name: "severity", label: "Severity", type: "select", options: ["critical", "high", "medium", "low"] },
          { name: "owner", label: "Accountable owner" },
          { name: "due_date", label: "Target resolution", type: "date" },
          { name: "description", label: "Condition observed", type: "textarea", required: true },
          { name: "root_cause", label: "Root cause analysis", type: "textarea" },
          { name: "recommendation", label: "Recommendation", type: "textarea" },
          { name: "management_response", label: "Management response", type: "textarea" },
        ]}
        initialValues={{ severity: "medium" }}
        onSubmit={addFinding}
        submitting={saving}
        submitLabel="Raise finding"
      />

      <FormDialog
        open={progressOpen}
        onOpenChange={setProgressOpen}
        title="Update engagement progress"
        fields={[
          { name: "checklist_progress", label: "Checklist complete (%)", type: "number" },
          { name: "status", label: "Status", type: "select", options: ["planned", "fieldwork", "reporting", "closed"] },
        ]}
        initialValues={{ checklist_progress: engagement.checklist_progress || 0, status: engagement.status }}
        onSubmit={saveProgress}
        submitting={saving}
        submitLabel="Save progress"
      />
    </>
  );
}
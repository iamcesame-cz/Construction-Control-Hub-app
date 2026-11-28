const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { logAction } from "@/lib/auditLog";
import { canAudit, isAdmin } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import Panel from "@/components/Panel";
import DataTable from "@/components/DataTable";
import StatusBadge from "@/components/StatusBadge";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authed/audit/findings")({ component: FindingsPage });

const NEXT_STATUS = { open: "in_progress", in_progress: "resolved", resolved: "closed" };

function FindingsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [severity, setSeverity] = useState("all");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: findings = [] } = useRecords("AuditFinding");
  const { data: engagements = [] } = useRecords("AuditEngagement");

  const filtered = severity === "all" ? findings : findings.filter((f) => f.severity === severity);
  const canEdit = canAudit(user) || isAdmin(user);

  const addFinding = async (values) => {
    setSaving(true);
    const engagement = engagements.find((e) => e.id === values.engagement_id);
    const created = await db.entities.AuditFinding.create({
      ...values,
      engagement_title: engagement?.title || "",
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
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["AuditFinding"] });
  };

  const update = async (values) => {
    setSaving(true);
    const engagement = engagements.find((e) => e.id === values.engagement_id);
    await db.entities.AuditFinding.update(editing.id, {
      ...values,
      engagement_title: engagement?.title || "",
    });
    await logAction({
      user,
      action: "Updated audit finding",
      module: "Internal Audit",
      entityType: "AuditFinding",
      entityId: editing.id,
      detail: `${values.code || editing.code} — ${values.title || editing.title}`,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["AuditFinding"] });
  };

  const advance = async (finding) => {
    const next = NEXT_STATUS[finding.status];
    if (!next) return;
    await db.entities.AuditFinding.update(finding.id, { status: next });
    await logAction({
      user,
      action: `Finding marked ${next.replace(/_/g, " ")}`,
      module: "Internal Audit",
      entityType: "AuditFinding",
      entityId: finding.id,
      detail: `${finding.code || finding.title}`,
    });
    qc.invalidateQueries({ queryKey: ["AuditFinding"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Internal Audit"
        title="Findings register"
        description="Every exception raised, its root cause, recommendation and resolution status."
      >
        {canEdit ? (
          <Button onClick={() => setOpen(true)} className="bg-brand hover:bg-brand-soft">
            <Plus className="mr-1.5 h-4 w-4" /> Raise finding
          </Button>
        ) : null}
        <ClearDataButton tables={["audit_finding"]} label="finding" />
      </PageHeader>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {["critical", "high", "medium", "low"].map((sev) => (
          <div key={sev} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{sev}</p>
            <p className="num mt-1 text-lg font-bold text-slate-900">
              {findings.filter((f) => f.severity === sev && ["open", "in_progress"].includes(f.status)).length}
            </p>
            <p className="text-[11px] text-slate-400">open</p>
          </div>
        ))}
      </div>

      <Panel
        title="Findings"
        bodyClassName="p-0"
        action={
          <Select value={severity} onValueChange={setSeverity}>
            <SelectTrigger className="h-9 w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["all", "critical", "high", "medium", "low"].map((s) => (
                <SelectItem key={s} value={s} className="capitalize">
                  {s === "all" ? "All severities" : s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      >
        <DataTable
          rows={filtered}
          empty={<p className="px-5 py-10 text-center text-xs text-slate-400">No findings recorded.</p>}
          columns={[
            {
              key: "title",
              label: "Finding",
              render: (f) => (
                <div className="max-w-md">
                  <p className="font-semibold text-slate-900">{f.title}</p>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    {f.code || "—"} · {f.engagement_title || f.area || ""}
                  </p>
                </div>
              ),
            },
            { key: "severity", label: "Severity", render: (f) => <StatusBadge value={f.severity} /> },
            { key: "owner", label: "Owner", render: (f) => f.owner || "—" },
            { key: "due_date", label: "Due", render: (f) => formatDate(f.due_date) },
            { key: "status", label: "Status", render: (f) => <StatusBadge value={f.status} /> },
            ...(canEdit
              ? [
                  {
                    key: "edit",
                    label: "",
                    render: (f) => (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={(e) => { e.stopPropagation(); setEditing(f); }}>
                        Edit
                      </Button>
                    ),
                  },
                ]
              : []),
            {
              key: "action",
              label: "",
              align: "right",
              render: (f) =>
                NEXT_STATUS[f.status] && canEdit ? (
                  <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => advance(f)}>
                    {f.status === "open" ? "Start" : f.status === "in_progress" ? "Resolve" : "Close"}
                  </Button>
                ) : (
                  <Link to="/audit/actions" className="text-[11px] font-semibold text-brand-blue">
                    Actions
                  </Link>
                ),
            },
          ]}
        />
      </Panel>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Raise audit finding"
        fields={[
          {
            name: "engagement_id",
            label: "Engagement",
            type: "select",
            options: engagements.map((e) => ({ value: e.id, label: e.title })),
            required: true,
          },
          { name: "title", label: "Finding title", required: true, span: 2 },
          { name: "code", label: "Finding code", placeholder: "AF-2026-001" },
          { name: "area", label: "Process / area" },
          { name: "severity", label: "Severity", type: "select", options: ["critical", "high", "medium", "low"] },
          { name: "owner", label: "Accountable owner" },
          { name: "due_date", label: "Target resolution", type: "date" },
          { name: "description", label: "Condition observed", type: "textarea", required: true },
          { name: "root_cause", label: "Root cause", type: "textarea" },
          { name: "recommendation", label: "Recommendation", type: "textarea" },
          { name: "management_response", label: "Management response", type: "textarea" },
        ]}
        initialValues={{ severity: "medium" }}
        onSubmit={addFinding}
        submitting={saving}
        submitLabel="Raise finding"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit finding"
        description="Update the finding record. The resolution trail is preserved."
        fields={[
          {
            name: "engagement_id",
            label: "Engagement",
            type: "select",
            options: engagements.map((e) => ({ value: e.id, label: e.title })),
            required: true,
          },
          { name: "title", label: "Finding title", required: true, span: 2 },
          { name: "code", label: "Finding code", placeholder: "AF-2026-001" },
          { name: "area", label: "Process / area" },
          { name: "severity", label: "Severity", type: "select", options: ["critical", "high", "medium", "low"] },
          { name: "owner", label: "Accountable owner" },
          { name: "due_date", label: "Target resolution", type: "date" },
          { name: "description", label: "Condition observed", type: "textarea", required: true },
          { name: "root_cause", label: "Root cause", type: "textarea" },
          { name: "recommendation", label: "Recommendation", type: "textarea" },
          { name: "management_response", label: "Management response", type: "textarea" },
        ]}
        initialValues={editing || {}}
        onSubmit={update}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
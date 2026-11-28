const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, ListChecks } from "lucide-react";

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
import EmptyState from "@/components/EmptyState";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/audit/actions")({ component: ActionsPage });

const NEXT = { pending: "in_progress", in_progress: "completed", completed: "verified" };

function ActionsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: actions = [] } = useRecords("CorrectiveAction");
  const { data: findings = [] } = useRecords("AuditFinding");

  const isOverdue = (a) => !["completed", "verified"].includes(a.status) && a.due_date && new Date(a.due_date) < new Date();
  const canEdit = canAudit(user) || isAdmin(user);

  const addAction = async (values) => {
    setSaving(true);
    const finding = findings.find((f) => f.id === values.finding_id);
    const created = await db.entities.CorrectiveAction.create({
      ...values,
      finding_title: finding?.title || "",
      status: "pending",
    });
    await logAction({
      user,
      action: "Assigned corrective action",
      module: "Internal Audit",
      entityType: "CorrectiveAction",
      entityId: created.id,
      detail: `${created.action} → ${created.owner || "unassigned"}`,
    });
    setSaving(false);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["CorrectiveAction"] });
  };

  const update = async (values) => {
    setSaving(true);
    const finding = findings.find((f) => f.id === values.finding_id);
    await db.entities.CorrectiveAction.update(editing.id, {
      ...values,
      finding_title: finding?.title || "",
    });
    await logAction({
      user,
      action: "Updated corrective action",
      module: "Internal Audit",
      entityType: "CorrectiveAction",
      entityId: editing.id,
      detail: values.action || editing.action,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["CorrectiveAction"] });
  };

  const advance = async (action) => {
    const next = NEXT[action.status];
    if (!next) return;
    const patch = { status: next };
    if (next === "verified") patch.verification_note = "Verified by internal audit with supporting evidence.";
    if (next === "completed") patch.completed_date = new Date().toISOString().slice(0, 10);
    await db.entities.CorrectiveAction.update(action.id, patch);
    if (next === "verified" && action.finding_id) {
      await db.entities.AuditFinding.update(action.finding_id, { status: "resolved" });
    }
    await logAction({
      user,
      action: `Corrective action ${next}`,
      module: "Internal Audit",
      entityType: "CorrectiveAction",
      entityId: action.id,
      detail: action.action,
    });
    qc.invalidateQueries({ queryKey: ["CorrectiveAction"] });
    qc.invalidateQueries({ queryKey: ["AuditFinding"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Internal Audit"
        title="Corrective action tracking"
        description="Management commitments against audit findings, with independent verification."
      >
        {canEdit ? (
          <Button onClick={() => setOpen(true)} className="bg-brand hover:bg-brand-soft">
            <Plus className="mr-1.5 h-4 w-4" /> Assign action
          </Button>
        ) : null}
        <ClearDataButton tables={["corrective_action"]} label="corrective action" />
      </PageHeader>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Open", value: actions.filter((a) => ["pending", "in_progress"].includes(a.status)).length },
          { label: "Overdue", value: actions.filter(isOverdue).length },
          { label: "Awaiting verification", value: actions.filter((a) => a.status === "completed").length },
          { label: "Verified", value: actions.filter((a) => a.status === "verified").length },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{s.label}</p>
            <p className="num mt-1 text-lg font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel title="Action tracker" bodyClassName="p-0">
        <DataTable
          rows={actions}
          empty={
            <EmptyState
              icon={ListChecks}
              title="No corrective actions"
              description="Assign actions against open findings so management responses can be tracked to closure."
            />
          }
          columns={[
            {
              key: "action",
              label: "Action",
              render: (a) => (
                <div className="max-w-md">
                  <p className="font-semibold text-slate-900">{a.action}</p>
                  <p className="text-[11px] text-slate-400">{a.finding_title || "Linked finding"}</p>
                </div>
              ),
            },
            { key: "owner", label: "Owner", render: (a) => a.owner || "—" },
            {
              key: "due_date",
              label: "Due",
              render: (a) => (
                <span className={isOverdue(a) ? "font-semibold text-rose-600" : ""}>
                  {formatDate(a.due_date)}
                  {isOverdue(a) ? " · overdue" : ""}
                </span>
              ),
            },
            { key: "status", label: "Status", render: (a) => <StatusBadge value={a.status} /> },
            ...(canEdit
              ? [
                  {
                    key: "edit",
                    label: "",
                    render: (a) => (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={(e) => { e.stopPropagation(); setEditing(a); }}>
                        Edit
                      </Button>
                    ),
                  },
                ]
              : []),
            {
              key: "next",
              label: "",
              align: "right",
              render: (a) =>
                NEXT[a.status] && canEdit ? (
                  <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => advance(a)}>
                    {a.status === "pending" ? "Start" : a.status === "in_progress" ? "Mark done" : "Verify"}
                  </Button>
                ) : null,
            },
          ]}
        />
      </Panel>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Assign corrective action"
        fields={[
          {
            name: "finding_id",
            label: "Linked finding",
            type: "select",
            options: findings.map((f) => ({ value: f.id, label: `${f.code || ""} ${f.title}`.trim() })),
            required: true,
          },
          { name: "action", label: "Action required", type: "textarea", required: true },
          { name: "owner", label: "Action owner" },
          { name: "due_date", label: "Due date", type: "date" },
        ]}
        onSubmit={addAction}
        submitting={saving}
        submitLabel="Assign action"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit corrective action"
        description="Update the action record. The verification trail is preserved."
        fields={[
          {
            name: "finding_id",
            label: "Linked finding",
            type: "select",
            options: findings.map((f) => ({ value: f.id, label: `${f.code || ""} ${f.title}`.trim() })),
            required: true,
          },
          { name: "action", label: "Action required", type: "textarea", required: true },
          { name: "owner", label: "Action owner" },
          { name: "due_date", label: "Due date", type: "date" },
        ]}
        initialValues={editing || {}}
        onSubmit={update}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, ClipboardList } from "lucide-react";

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

export const Route = createFileRoute("/_authed/audit/engagements")({ component: EngagementsPage });

function EngagementsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const { data: engagements = [], isLoading } = useRecords("AuditEngagement");

  const update = async (values) => {
    setSaving(true);
    await db.entities.AuditEngagement.update(editing.id, {
      ...values,
      year: Number(values.year) || new Date().getFullYear(),
    });
    await logAction({
      user,
      action: "Updated audit engagement",
      module: "Internal Audit",
      entityType: "AuditEngagement",
      entityId: editing.id,
      detail: values.title || editing.title,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["AuditEngagement"] });
  };

  const create = async (values) => {
    setSaving(true);
    const year = Number(values.year) || new Date().getFullYear();
    const created = await db.entities.AuditEngagement.create({
      ...values,
      year,
      checklist_progress: 0,
      status: values.status || "planned",
    });
    await logAction({
      user,
      action: "Created audit engagement",
      module: "Internal Audit",
      entityType: "AuditEngagement",
      entityId: created.id,
      detail: `${created.title} (${year})`,
    });
    setSaving(false);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["AuditEngagement"] });
  };

  const canCreate = canAudit(user) || isAdmin(user);

  return (
    <>
      <PageHeader
        eyebrow="Internal Audit"
        title="Audit engagements"
        description="Annual plan execution — from planning through fieldwork, reporting and closure."
      >
        {canCreate ? (
          <Button onClick={() => setOpen(true)} className="bg-brand hover:bg-brand-soft">
            <Plus className="mr-1.5 h-4 w-4" /> New engagement
          </Button>
        ) : null}
        <ClearDataButton tables={["audit_engagement"]} label="engagement" />
      </PageHeader>

      <Panel title={`${engagements.length} engagement(s)`} bodyClassName="p-0">
        {isLoading ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">Loading engagements…</p>
        ) : (
          <DataTable
            rows={engagements}
            onOpen={(row) => navigate({ to: "/audit/engagements/$engagementId", params: { engagementId: row.id } })}
            empty={
              <EmptyState
                icon={ClipboardList}
                title="No audit engagements yet"
                description="Create an engagement from the approved annual audit plan to begin fieldwork."
              />
            }
            columns={[
              {
                key: "title",
                label: "Engagement",
                render: (e) => (
                  <div>
                    <p className="font-semibold text-slate-900">{e.title}</p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">
                      {e.code || "—"} · {e.year || ""}
                    </p>
                  </div>
                ),
              },
              { key: "audit_area", label: "Area", render: (e) => e.audit_area || "—" },
              { key: "type", label: "Type", render: (e) => <StatusBadge value={e.type} /> },
              { key: "risk_rating", label: "Risk", render: (e) => <StatusBadge value={e.risk_rating} /> },
              { key: "lead_auditor", label: "Lead", render: (e) => e.lead_auditor || "—" },
              { key: "end_date", label: "Target", render: (e) => formatDate(e.end_date) },
              {
                key: "progress",
                label: "Progress",
                render: (e) => (
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-slate-800" style={{ width: `${e.checklist_progress || 0}%` }} />
                    </div>
                    <span className="num text-[11px] text-slate-500">{e.checklist_progress || 0}%</span>
                  </div>
                ),
              },
              { key: "status", label: "Status", render: (e) => <StatusBadge value={e.status} /> },
              ...(canCreate
                ? [
                    {
                      key: "edit",
                      label: "",
                      render: (e) => (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px]"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setEditing(e);
                          }}
                        >
                          Edit
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </Panel>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="New audit engagement"
        description="Engagements are created from the annual audit plan and assigned to a lead auditor."
        fields={[
          { name: "title", label: "Engagement title", required: true, span: 2 },
          { name: "code", label: "Reference code", placeholder: "AE-2026-01" },
          { name: "audit_area", label: "Audit area", placeholder: "Procurement, Finance, Projects" },
          { name: "year", label: "Plan year", type: "number" },
          { name: "type", label: "Audit type", type: "select", options: ["operational", "financial", "compliance", "project", "special"] },
          { name: "risk_rating", label: "Risk rating", type: "select", options: ["high", "medium", "low"] },
          { name: "status", label: "Status", type: "select", options: ["planned", "fieldwork", "reporting", "closed"] },
          { name: "lead_auditor", label: "Lead auditor" },
          { name: "start_date", label: "Start date", type: "date" },
          { name: "end_date", label: "Target completion", type: "date" },
          { name: "objectives", label: "Objectives", type: "textarea" },
          { name: "scope", label: "Scope", type: "textarea" },
        ]}
        initialValues={{ status: "planned", type: "operational", risk_rating: "medium", year: new Date().getFullYear() }}
        onSubmit={create}
        submitting={saving}
        submitLabel="Create engagement"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit engagement"
        description="Update the engagement record. Checklist progress is preserved."
        fields={[
          { name: "title", label: "Engagement title", required: true, span: 2 },
          { name: "code", label: "Reference code", placeholder: "AE-2026-01" },
          { name: "audit_area", label: "Audit area", placeholder: "Procurement, Finance, Projects" },
          { name: "year", label: "Plan year", type: "number" },
          { name: "type", label: "Audit type", type: "select", options: ["operational", "financial", "compliance", "project", "special"] },
          { name: "risk_rating", label: "Risk rating", type: "select", options: ["high", "medium", "low"] },
          { name: "status", label: "Status", type: "select", options: ["planned", "fieldwork", "reporting", "closed"] },
          { name: "lead_auditor", label: "Lead auditor" },
          { name: "start_date", label: "Start date", type: "date" },
          { name: "end_date", label: "Target completion", type: "date" },
          { name: "objectives", label: "Objectives", type: "textarea" },
          { name: "scope", label: "Scope", type: "textarea" },
        ]}
        initialValues={editing || {}}
        onSubmit={update}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
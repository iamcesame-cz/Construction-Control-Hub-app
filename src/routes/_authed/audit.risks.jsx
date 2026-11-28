const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, AlertTriangle } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { logAction } from "@/lib/auditLog";
import { isAdmin } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import Panel from "@/components/Panel";
import DataTable from "@/components/DataTable";
import StatusBadge from "@/components/StatusBadge";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/audit/risks")({ component: RiskRegister });

function RiskRegister() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const { data: risks = [] } = useRecords("RiskItem");

  const update = async (values) => {
    setSaving(true);
    const likelihood = Number(values.likelihood) || 1;
    const impact = Number(values.impact) || 1;
    await db.entities.RiskItem.update(editing.id, {
      ...values,
      likelihood,
      impact,
      score: likelihood * impact,
    });
    await logAction({
      user,
      action: "Updated risk",
      module: "Internal Audit",
      entityType: "RiskItem",
      entityId: editing.id,
      detail: values.title || editing.title,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["RiskItem"] });
  };

  const addRisk = async (values) => {
    setSaving(true);
    const likelihood = Number(values.likelihood) || 1;
    const impact = Number(values.impact) || 1;
    const created = await db.entities.RiskItem.create({
      ...values,
      likelihood,
      impact,
      score: likelihood * impact,
      status: values.status || "open",
    });
    await logAction({
      user,
      action: "Added risk to register",
      module: "Internal Audit",
      entityType: "RiskItem",
      entityId: created.id,
      detail: `${created.title} — score ${created.score}`,
    });
    setSaving(false);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["RiskItem"] });
  };

  const cycleStatus = async (risk) => {
    const next = { open: "monitored", monitored: "mitigated", mitigated: "mitigated", accepted: "accepted" }[risk.status] || "monitored";
    await db.entities.RiskItem.update(risk.id, { status: next });
    await logAction({
      user,
      action: `Risk marked ${next}`,
      module: "Internal Audit",
      entityType: "RiskItem",
      entityId: risk.id,
      detail: risk.title,
    });
    qc.invalidateQueries({ queryKey: ["RiskItem"] });
  };

  const high = risks.filter((r) => (Number(r.score) || 0) >= 15);

  return (
    <>
      <PageHeader
        eyebrow="Internal Audit"
        title="Risk register"
        description="Company-wide risks scored by likelihood and impact, with owners and mitigations."
      >
        <Button onClick={() => setOpen(true)} className="bg-brand hover:bg-brand-soft">
          <Plus className="mr-1.5 h-4 w-4" /> Add risk
        </Button>
        <ClearDataButton tables={["risk_item"]} label="risk" />
      </PageHeader>

      {high.length ? (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p className="text-xs leading-relaxed text-rose-800">
            <span className="font-semibold">{high.length} high-exposure risk(s)</span> require an audit engagement in the annual plan.
          </p>
        </div>
      ) : null}

      <Panel title="Register" bodyClassName="p-0">
        <DataTable
          rows={risks}
          empty={<p className="px-5 py-10 text-center text-xs text-slate-400">The risk register is empty. Add the first company risk.</p>}
          columns={[
            {
              key: "title",
              label: "Risk",
              render: (r) => (
                <div>
                  <p className="font-semibold text-slate-900">{r.title}</p>
                  <p className="text-[11px] text-slate-400">{r.area || "—"}</p>
                </div>
              ),
            },
            { key: "likelihood", label: "Likelihood", align: "right" },
            { key: "impact", label: "Impact", align: "right" },
            {
              key: "score",
              label: "Score",
              align: "right",
              render: (r) => {
                const score = Number(r.score) || (Number(r.likelihood) || 0) * (Number(r.impact) || 0);
                const tone = score >= 15 ? "text-rose-600" : score >= 8 ? "text-amber-600" : "text-emerald-600";
                return <span className={`num font-bold ${tone}`}>{score}</span>;
              },
            },
            { key: "owner", label: "Owner", render: (r) => r.owner || "—" },
            { key: "review_date", label: "Review", render: (r) => formatDate(r.review_date) },
            { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
            ...(isAdmin(user)
              ? [
                  {
                    key: "edit",
                    label: "",
                    render: (r) => (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={(e) => { e.stopPropagation(); setEditing(r); }}>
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
              render: (r) => (
                <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => cycleStatus(r)}>
                  Update
                </Button>
              ),
            },
          ]}
        />
      </Panel>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Add risk"
        description="Scores are calculated as likelihood × impact."
        fields={[
          { name: "title", label: "Risk title", required: true, span: 2 },
          { name: "area", label: "Process / area", placeholder: "Procurement, cash management" },
          { name: "owner", label: "Risk owner" },
          { name: "likelihood", label: "Likelihood (1-5)", type: "select", options: ["1", "2", "3", "4", "5"] },
          { name: "impact", label: "Impact (1-5)", type: "select", options: ["1", "2", "3", "4", "5"] },
          { name: "review_date", label: "Next review", type: "date" },
          { name: "status", label: "Status", type: "select", options: ["open", "monitored", "mitigated", "accepted"] },
          { name: "description", label: "Description", type: "textarea" },
          { name: "mitigation", label: "Mitigation plan", type: "textarea" },
        ]}
        initialValues={{ likelihood: "3", impact: "3", status: "open" }}
        onSubmit={addRisk}
        submitting={saving}
        submitLabel="Add risk"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit risk"
        description="Scores recalculate as likelihood × impact on save."
        fields={[
          { name: "title", label: "Risk title", required: true, span: 2 },
          { name: "area", label: "Process / area", placeholder: "Procurement, cash management" },
          { name: "owner", label: "Risk owner" },
          { name: "likelihood", label: "Likelihood (1-5)", type: "select", options: ["1", "2", "3", "4", "5"] },
          { name: "impact", label: "Impact (1-5)", type: "select", options: ["1", "2", "3", "4", "5"] },
          { name: "review_date", label: "Next review", type: "date" },
          { name: "status", label: "Status", type: "select", options: ["open", "monitored", "mitigated", "accepted"] },
          { name: "description", label: "Description", type: "textarea" },
          { name: "mitigation", label: "Mitigation plan", type: "textarea" },
        ]}
        initialValues={editing || {}}
        onSubmit={update}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
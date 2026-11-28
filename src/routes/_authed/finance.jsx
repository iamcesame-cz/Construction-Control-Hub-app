const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Wallet } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { logAction } from "@/lib/auditLog";
import { isAdmin } from "@/lib/roles";
import { peso, formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import Panel from "@/components/Panel";
import DataTable from "@/components/DataTable";
import StatusBadge from "@/components/StatusBadge";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/finance")({ component: FinancePage });

const CATEGORY_COLORS = {
  materials: "bg-slate-800",
  labor: "bg-amber-500",
  equipment: "bg-sky-600",
  fuel: "bg-emerald-600",
  transport: "bg-violet-500",
  utilities: "bg-rose-500",
  other: "bg-slate-400",
};

function FinancePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: expenses = [] } = useRecords("Expense");
  const { data: projects = [] } = useRecords("Project");

  const total = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const pending = expenses.filter((e) => e.status === "pending");
  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category || "other"] = (acc[e.category || "other"] || 0) + (Number(e.amount) || 0);
    return acc;
  }, {});

  const addExpense = async (values) => {
    setSaving(true);
    const project = projects.find((p) => p.id === values.project_id);
    const created = await db.entities.Expense.create({
      ...values,
      project_name: project?.name || "",
      recorded_by: user?.full_name || user?.email,
      status: "pending",
    });
    if (project) {
      await db.entities.Project.update(project.id, {
        spent: (Number(project.spent) || 0) + (Number(values.amount) || 0),
      });
    }
    await logAction({
      user,
      action: "Recorded expense",
      module: "Finance",
      entityType: "Expense",
      entityId: created.id,
      detail: `${created.description} — ${peso(created.amount)}`,
    });
    setSaving(false);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["Expense"] });
    qc.invalidateQueries({ queryKey: ["Project"] });
  };

  const setStatus = async (expense, status) => {
    await db.entities.Expense.update(expense.id, { status });
    await logAction({
      user,
      action: `Expense ${status}`,
      module: "Finance",
      entityType: "Expense",
      entityId: expense.id,
      detail: `${expense.description} — ${peso(expense.amount)}`,
    });
    qc.invalidateQueries({ queryKey: ["Expense"] });
  };

  const update = async (values) => {
    setSaving(true);
    const project = projects.find((p) => p.id === values.project_id);
    await db.entities.Expense.update(editing.id, {
      ...values,
      project_name: project?.name || "",
    });
    await logAction({
      user,
      action: "Updated expense",
      module: "Finance",
      entityType: "Expense",
      entityId: editing.id,
      detail: `${values.description || editing.description} — ${peso(values.amount)}`,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["Expense"] });
    qc.invalidateQueries({ queryKey: ["Project"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Internal Controls"
        title="Finance & expense monitoring"
        description="All project disbursements, verified against budget before posting."
      >
        <Button onClick={() => setOpen(true)} className="bg-brand hover:bg-brand-soft">
          <Plus className="mr-1.5 h-4 w-4" /> Record expense
        </Button>
        <ClearDataButton tables={["expense"]} label="expense" />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total recorded", value: peso(total) },
          { label: "Awaiting verification", value: pending.length },
          { label: "Pending value", value: peso(pending.reduce((s, e) => s + (Number(e.amount) || 0), 0)) },
          { label: "Rejected", value: expenses.filter((e) => e.status === "rejected").length },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{s.label}</p>
            <p className="num mt-1 text-lg font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Spend by category" className="lg:col-span-1">
          {Object.keys(byCategory).length === 0 ? (
            <p className="text-xs text-slate-400">No expenses recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(byCategory)
                .sort((a, b) => b[1] - a[1])
                .map(([cat, amt]) => (
                  <li key={cat}>
                    <div className="flex justify-between text-[12px]">
                      <span className="capitalize text-slate-600">{cat}</span>
                      <span className="num font-semibold text-slate-800">{peso(amt)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${CATEGORY_COLORS[cat] || "bg-slate-400"}`} style={{ width: `${(amt / total) * 100}%` }} />
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </Panel>

        <Panel title="Expense register" className="lg:col-span-2" bodyClassName="p-0">
          <DataTable
            rows={expenses}
            empty={
              <div className="flex flex-col items-center px-5 py-12 text-center">
                <Wallet className="mb-2 h-6 w-6 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">No expenses recorded</p>
                <p className="text-xs text-slate-400">Log a disbursement to keep budget utilisation accurate.</p>
              </div>
            }
            columns={[
              {
                key: "description",
                label: "Description",
                render: (e) => (
                  <div>
                    <p className="font-semibold text-slate-900">{e.description}</p>
                    <p className="text-[11px] capitalize text-slate-400">{e.category} · {e.vendor || "—"}</p>
                  </div>
                ),
              },
              { key: "project_name", label: "Project", render: (e) => <span className="text-xs">{e.project_name || "—"}</span> },
              { key: "amount", label: "Amount", align: "right", render: (e) => <span className="num font-semibold">{peso(e.amount)}</span> },
              { key: "expense_date", label: "Date", render: (e) => formatDate(e.expense_date || e.created_date) },
              { key: "status", label: "Status", render: (e) => <StatusBadge value={e.status} /> },
              ...(isAdmin(user)
                ? [
                    {
                      key: "edit",
                      label: "",
                      render: (e) => (
                        <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={(ev) => { ev.stopPropagation(); setEditing(e); }}>
                          Edit
                        </Button>
                      ),
                    },
                  ]
                : []),
              {
                key: "actions",
                label: "",
                align: "right",
                render: (e) => (
                  <div className="flex justify-end gap-1">
                    {e.status === "pending" ? (
                      <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => setStatus(e, "verified")}>
                        Verify
                      </Button>
                    ) : null}
                    {e.status === "verified" ? (
                      <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => setStatus(e, "approved")}>
                        Approve
                      </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        </Panel>
      </div>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Record expense"
        description="Expenses post to the project's cost incurred and require verification."
        fields={[
          { name: "description", label: "Description", required: true, span: 2 },
          {
            name: "project_id",
            label: "Project",
            type: "select",
            options: projects.map((p) => ({ value: p.id, label: p.name })),
            required: true,
          },
          {
            name: "category",
            label: "Category",
            type: "select",
            options: ["materials", "labor", "equipment", "fuel", "transport", "utilities", "other"],
          },
          { name: "amount", label: "Amount (PHP)", type: "number", required: true },
          { name: "expense_date", label: "Expense date", type: "date" },
          { name: "vendor", label: "Vendor / payee" },
          { name: "payment_method", label: "Payment method", placeholder: "Cash, cheque, bank transfer" },
        ]}
        initialValues={{ category: "materials" }}
        onSubmit={addExpense}
        submitting={saving}
        submitLabel="Record expense"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit expense"
        description="Update the expense record. Budget utilisation recalculates on save."
        fields={[
          { name: "description", label: "Description", required: true, span: 2 },
          {
            name: "project_id",
            label: "Project",
            type: "select",
            options: projects.map((p) => ({ value: p.id, label: p.name })),
            required: true,
          },
          {
            name: "category",
            label: "Category",
            type: "select",
            options: ["materials", "labor", "equipment", "fuel", "transport", "utilities", "other"],
          },
          { name: "amount", label: "Amount (PHP)", type: "number", required: true },
          { name: "expense_date", label: "Expense date", type: "date" },
          { name: "vendor", label: "Vendor / payee" },
          { name: "payment_method", label: "Payment method", placeholder: "Cash, cheque, bank transfer" },
        ]}
        initialValues={editing || {}}
        onSubmit={update}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
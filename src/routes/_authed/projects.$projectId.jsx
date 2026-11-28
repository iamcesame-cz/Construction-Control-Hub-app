const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MapPin, User, CalendarDays, Plus } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { logAction } from "@/lib/auditLog";
import { isAdmin } from "@/lib/roles";
import { peso, shortPeso, formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import DataTable from "@/components/DataTable";
import StatusBadge from "@/components/StatusBadge";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/projects/$projectId")({ component: ProjectDetail });

function Metric({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
      <p className="num mt-1 text-lg font-bold text-slate-900">{value}</p>
      {hint ? <p className="text-[11px] text-slate-400">{hint}</p> : null}
    </div>
  );
}

function ProjectDetail() {
  const { projectId } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: project, isLoading } = useQuery({
    queryKey: ["Project", projectId],
    queryFn: () => db.entities.Project.get(projectId),
  });
  const { data: expenses = [] } = useRecords("Expense", { project_id: projectId });
  const { data: orders = [] } = useRecords("PurchaseOrder", { project_id: projectId });
  const { data: stock = [] } = useRecords("InventoryItem", { project_id: projectId });

  if (isLoading) return <p className="py-16 text-center text-sm text-slate-400">Loading project…</p>;
  if (!project) return <p className="py-16 text-center text-sm text-slate-400">Project not found.</p>;

  const spent = Number(project.spent) || 0;
  const budget = Number(project.budget) || 0;
  const pct = budget ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
  const committed = orders
    .filter((o) => !["cancelled", "received"].includes(o.status))
    .reduce((s, o) => s + (Number(o.total_amount) || 0), 0);

  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category || "other"] = (acc[e.category || "other"] || 0) + (Number(e.amount) || 0);
    return acc;
  }, {});

  const saveProgress = async (values) => {
    setSaving(true);
    await db.entities.Project.update(projectId, {
      progress: Number(values.progress),
      spent: Number(values.spent),
      status: values.status,
    });
    await logAction({
      user,
      action: "Updated project accomplishment",
      module: "Projects",
      entityType: "Project",
      entityId: projectId,
      detail: `${project.name} — ${values.progress}% complete, ${peso(values.spent)} incurred`,
    });
    setSaving(false);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["Project"] });
  };

  return (
    <>
      <Link to="/projects" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-3.5 w-3.5" /> All projects
      </Link>

      <PageHeader eyebrow={project.code || "Project"} title={project.name} description={project.description}>
        <StatusBadge value={project.status} className="text-[11px]" />
        {isAdmin(user) ? (
          <Button variant="outline" onClick={() => setOpen(true)}>
            Update status
          </Button>
        ) : null}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Approved budget" value={peso(budget)} />
        <Metric label="Cost incurred" value={peso(spent)} hint={`${pct}% utilised`} />
        <Metric label="Remaining" value={peso(Math.max(0, budget - spent))} />
        <Metric label="Committed (POs)" value={shortPeso(committed)} hint={`${orders.length} orders`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Physical accomplishment" className="lg:col-span-2">
          <div className="flex items-end justify-between">
            <p className="num text-3xl font-bold text-slate-900">{project.progress || 0}%</p>
            <p className="text-xs text-slate-500">Budget used: {pct}%</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, project.progress || 0)}%` }} />
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${pct > 85 ? "bg-rose-500" : "bg-slate-800"}`} style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div className="flex items-start gap-2 text-xs text-slate-600">
              <User className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
              <div>
                <p className="font-semibold text-slate-800">{project.manager_name || "Unassigned"}</p>
                <p className="text-slate-400">{project.manager_email || "Project manager"}</p>
              </div>
            </div>
            <div className="flex items-start gap-2 text-xs text-slate-600">
              <MapPin className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
              <div>
                <p className="font-semibold text-slate-800">{project.location || "—"}</p>
                <p className="text-slate-400">Site location</p>
              </div>
            </div>
            <div className="flex items-start gap-2 text-xs text-slate-600">
              <CalendarDays className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
              <div>
                <p className="font-semibold text-slate-800">{formatDate(project.target_end_date)}</p>
                <p className="text-slate-400">Started {formatDate(project.start_date)}</p>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Cost by category">
          {Object.keys(byCategory).length === 0 ? (
            <p className="text-xs text-slate-400">No expenses recorded for this project yet.</p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(byCategory)
                .sort((a, b) => b[1] - a[1])
                .map(([cat, amt]) => {
                  const max = Math.max(...Object.values(byCategory));
                  return (
                    <li key={cat}>
                      <div className="flex justify-between text-[12px]">
                        <span className="capitalize text-slate-600">{cat}</span>
                        <span className="num font-semibold text-slate-800">{peso(amt)}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-slate-700" style={{ width: `${(amt / max) * 100}%` }} />
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Purchase orders" bodyClassName="p-0">
          <DataTable
            rows={orders}
            empty={<p className="px-5 py-8 text-center text-xs text-slate-400">No purchase orders yet.</p>}
            columns={[
              { key: "po_number", label: "PO", render: (o) => <span className="font-semibold text-slate-800">{o.po_number}</span> },
              { key: "supplier_name", label: "Supplier" },
              { key: "total_amount", label: "Amount", align: "right", render: (o) => <span className="num">{peso(o.total_amount)}</span> },
              { key: "status", label: "Status", render: (o) => <StatusBadge value={o.status} /> },
            ]}
          />
        </Panel>
        <Panel title="Material on site" bodyClassName="p-0">
          <DataTable
            rows={stock}
            empty={<p className="px-5 py-8 text-center text-xs text-slate-400">No inventory assigned to this project.</p>}
            columns={[
              { key: "name", label: "Item", render: (i) => <span className="font-semibold text-slate-800">{i.name}</span> },
              { key: "quantity", label: "On hand", align: "right", render: (i) => `${i.quantity} ${i.unit || ""}` },
              { key: "reorder_level", label: "Reorder at", align: "right" },
            ]}
          />
        </Panel>
      </div>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Update project status"
        description="Record the latest physical accomplishment and cost incurred."
        fields={[
          { name: "status", label: "Status", type: "select", options: ["planning", "active", "on_hold", "completed"] },
          { name: "progress", label: "Accomplishment (%)", type: "number" },
          { name: "spent", label: "Cost incurred (PHP)", type: "number" },
        ]}
        initialValues={{ status: project.status, progress: project.progress || 0, spent: spent }}
        onSubmit={saveProgress}
        submitting={saving}
        submitLabel="Save update"
      />
    </>
  );
}
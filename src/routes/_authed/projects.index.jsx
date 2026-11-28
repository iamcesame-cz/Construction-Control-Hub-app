const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Search, FolderKanban } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { logAction } from "@/lib/auditLog";
import { isAdmin } from "@/lib/roles";
import { peso, shortPeso, formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import Panel from "@/components/Panel";
import DataTable from "@/components/DataTable";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authed/projects/")({ component: ProjectsPage });

const FIELDS = [
  { name: "name", label: "Project name", required: true, span: 2 },
  { name: "code", label: "Project code", placeholder: "PRJ-2026-01" },
  { name: "client", label: "Client" },
  { name: "location", label: "Location" },
  { name: "status", label: "Status", type: "select", options: ["planning", "active", "on_hold", "completed"] },
  { name: "budget", label: "Approved budget (PHP)", type: "number" },
  { name: "start_date", label: "Start date", type: "date" },
  { name: "target_end_date", label: "Target completion", type: "date" },
  { name: "manager_name", label: "Project manager" },
  { name: "manager_email", label: "Manager email" },
  { name: "description", label: "Scope summary", type: "textarea" },
];

function ProjectsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const { data: projects = [], isLoading } = useRecords("Project");

  const filtered = projects.filter((p) =>
    [p.name, p.code, p.client, p.location].join(" ").toLowerCase().includes(search.toLowerCase()),
  );

  const totalBudget = projects.reduce((s, p) => s + (Number(p.budget) || 0), 0);
  const totalSpent = projects.reduce((s, p) => s + (Number(p.spent) || 0), 0);

  const create = async (values) => {
    setSaving(true);
    const created = await db.entities.Project.create({ ...values, spent: 0, progress: 0 });
    await logAction({
      user,
      action: "Created project",
      module: "Projects",
      entityType: "Project",
      entityId: created.id,
      detail: created.name,
    });
    setSaving(false);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["Project"] });
  };

  const update = async (values) => {
    setSaving(true);
    await db.entities.Project.update(editing.id, values);
    await logAction({
      user,
      action: "Updated project",
      module: "Projects",
      entityType: "Project",
      entityId: editing.id,
      detail: values.name || editing.name,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["Project"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Construction Operations"
        title="Projects"
        description="Every job site, its approved budget, cost incurred and physical accomplishment."
      >
        {isAdmin(user) ? (
          <Button onClick={() => setOpen(true)} className="bg-brand hover:bg-brand-soft">
            <Plus className="mr-1.5 h-4 w-4" /> New project
          </Button>
        ) : null}
        <ClearDataButton tables={["project"]} label="project" />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Projects", value: projects.length },
          { label: "Active", value: projects.filter((p) => p.status === "active").length },
          { label: "Total budget", value: shortPeso(totalBudget) },
          { label: "Cost incurred", value: shortPeso(totalSpent) },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{s.label}</p>
            <p className="num mt-1 text-lg font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel
        className="mt-4"
        title="Project register"
        bodyClassName="p-0"
        action={
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects"
              className="h-9 w-full pl-8 sm:w-64"
            />
          </div>
        }
      >
        {isLoading ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">Loading projects…</p>
        ) : (
          <DataTable
            rows={filtered}
            onOpen={(row) => navigate({ to: "/projects/$projectId", params: { projectId: row.id } })}
            empty={
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Register the first construction project to start tracking budgets, procurement and site records."
              />
            }
            columns={[
              {
                key: "name",
                label: "Project",
                render: (p) => (
                  <div>
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">{p.code || "—"}</p>
                  </div>
                ),
              },
              { key: "status", label: "Status", render: (p) => <StatusBadge value={p.status} /> },
              { key: "budget", label: "Budget", align: "right", render: (p) => <span className="num">{peso(p.budget)}</span> },
              {
                key: "util",
                label: "Utilisation",
                render: (p) => {
                  const pct = p.budget ? Math.min(100, Math.round((p.spent / p.budget) * 100)) : 0;
                  return (
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                        <div className={`h-full ${pct > 85 ? "bg-rose-500" : pct > 65 ? "bg-amber-500" : "bg-slate-800"}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="num text-[11px] text-slate-500">{pct}%</span>
                    </div>
                  );
                },
              },
              { key: "manager_name", label: "Manager", render: (p) => p.manager_name || "—" },
              { key: "target_end_date", label: "Target", render: (p) => formatDate(p.target_end_date) },
              ...(isAdmin(user)
                ? [
                    {
                      key: "edit",
                      label: "",
                      render: (p) => (
                        <Button
                          variant="outline"
                          className="h-7 px-2.5 text-[11px]"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing(p);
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
        title="New project"
        description="Set up the project record used across procurement, finance and audit."
        fields={FIELDS}
        initialValues={{ status: "planning" }}
        onSubmit={create}
        submitting={saving}
        submitLabel="Create project"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit project"
        description="Update the project record. Changes appear across procurement, finance and audit."
        fields={FIELDS}
        initialValues={editing || {}}
        onSubmit={update}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
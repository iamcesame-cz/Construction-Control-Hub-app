const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, ShieldAlert, Pencil } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { logAction } from "@/lib/auditLog";
import { JOB_ROLES, isAdmin } from "@/lib/roles";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import Panel from "@/components/Panel";
import DataTable from "@/components/DataTable";
import StatusBadge from "@/components/StatusBadge";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/staff")({ component: StaffPage });

function StaffPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["User", "list"],
    queryFn: () => db.entities.User.list(),
  });
  const { data: projects = [] } = useRecords("Project");

  if (!isAdmin(user)) {
    return (
      <>
        <PageHeader eyebrow="Administration" title="Employees & access" />
        <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-16 text-center shadow-sm">
          <ShieldAlert className="mb-3 h-7 w-7 text-rose-500" />
          <p className="text-sm font-semibold text-slate-800">Administrator access required</p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Employee accounts and role assignments are managed only by the system administrator, keeping a clear separation between
            administration and audit.
          </p>
        </div>
      </>
    );
  }

  const invite = async (values) => {
    setSaving(true);
    await db.users.inviteUser(values.email, values.role || "user");
    await logAction({
      user,
      action: "Invited employee",
      module: "Employees & Access",
      entityType: "User",
      entityId: values.email,
      detail: `${values.email} as ${values.role || "user"}`,
    });
    setSaving(false);
    setInviteOpen(false);
    qc.invalidateQueries({ queryKey: ["User"] });
  };

  const saveProfile = async (values) => {
    setSaving(true);
    await db.entities.User.update(editing.id, {
      job_role: values.job_role,
      department: values.department,
      phone: values.phone,
      employment_status: values.employment_status,
    });
    await logAction({
      user,
      action: "Updated employee access",
      module: "Employees & Access",
      entityType: "User",
      entityId: editing.id,
      detail: `${editing.email} — ${values.job_role}, ${values.employment_status}`,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["User"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Employees & access"
        description="Administrator-controlled accounts. Registration is by invitation only — no self sign-up."
      >
        <Button onClick={() => setInviteOpen(true)} className="bg-brand hover:bg-brand-soft">
          <UserPlus className="mr-1.5 h-4 w-4" /> Invite employee
        </Button>
        <ClearDataButton tables={["user"]} label="employee" />
      </PageHeader>

      <div className="mb-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p className="text-xs leading-relaxed text-slate-600">
          <span className="font-semibold">Separation of duties:</span> system administrators manage accounts and roles, while internal
          audit retains independent access to records and logs. App administrators can see all company data — assign the role sparingly.
        </p>
      </div>

      <Panel title={`${users.length} employee account(s)`} bodyClassName="p-0">
        {isLoading ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">Loading employees…</p>
        ) : (
          <DataTable
            rows={users}
            empty={<p className="px-5 py-10 text-center text-xs text-slate-400">No accounts yet. Invite your first employee.</p>}
            columns={[
              {
                key: "full_name",
                label: "Employee",
                render: (u) => (
                  <div>
                    <p className="font-semibold text-slate-900">{u.full_name || u.email}</p>
                    <p className="text-[11px] text-slate-400">{u.email}</p>
                  </div>
                ),
              },
              { key: "job_role", label: "Job role", render: (u) => u.job_role || "—" },
              { key: "department", label: "Department", render: (u) => u.department || "—" },
              { key: "phone", label: "Mobile", render: (u) => u.phone || "—" },
              {
                key: "role",
                label: "System role",
                render: (u) => (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${u.role === "admin" ? "bg-violet-100 text-violet-700" : "bg-slate-100 text-slate-600"}`}>
                    {u.role}
                  </span>
                ),
              },
              { key: "status", label: "Status", render: (u) => <StatusBadge value={u.employment_status || "active"} /> },
              {
                key: "actions",
                label: "",
                align: "right",
                render: (u) => (
                  <Button size="sm" variant="ghost" className="h-7 gap-1 text-[11px]" onClick={() => setEditing(u)}>
                    <Pencil className="h-3 w-3" /> Edit
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Panel>

      <FormDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        title="Invite employee"
        description="The employee receives an email invitation and creates their own password."
        fields={[
          { name: "email", label: "Company email", required: true, span: 2 },
          { name: "role", label: "System role", type: "select", options: [{ value: "user", label: "User" }, { value: "admin", label: "Administrator" }] },
        ]}
        initialValues={{ role: "user" }}
        onSubmit={invite}
        submitting={saving}
        submitLabel="Send invitation"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing ? `Access — ${editing.full_name || editing.email}` : "Access"}
        fields={[
          { name: "job_role", label: "Job role", type: "select", options: JOB_ROLES, span: 2 },
          { name: "department", label: "Department" },
          { name: "phone", label: "Mobile number", placeholder: "+63 917 000 0000" },
          { name: "employment_status", label: "Employment status", type: "select", options: ["active", "suspended"] },
        ]}
        initialValues={
          editing
            ? {
                job_role: editing.job_role || "",
                department: editing.department || "",
                phone: editing.phone || "",
                employment_status: editing.employment_status || "active",
              }
            : {}
        }
        onSubmit={saveProfile}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Inbox, Search } from "lucide-react";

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
import EmptyState from "@/components/EmptyState";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authed/requests/")({ component: RequestsPage });

const STATUSES = ["all", "submitted", "approved", "returned", "rejected", "paid"];

function RequestsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: requests = [], isLoading } = useRecords("Request", status === "all" ? null : { status });
  const { data: projects = [] } = useRecords("Project");

  const REQUEST_FIELDS = [
    { name: "title", label: "Request title", required: true, span: 2, placeholder: "e.g. Rebar supply — Tower B level 12" },
    {
      name: "type",
      label: "Request type",
      type: "select",
      options: [
        { value: "purchase_request", label: "Purchase request" },
        { value: "expense_reimbursement", label: "Expense reimbursement" },
        { value: "cash_advance", label: "Cash advance" },
        { value: "payment_request", label: "Payment request" },
        { value: "material_requisition", label: "Material requisition" },
      ],
    },
    { name: "amount", label: "Amount (PHP)", type: "number", required: true },
    {
      name: "project_id",
      label: "Project",
      type: "select",
      options: projects.map((p) => ({ value: p.id, label: p.name })),
      placeholder: "Select project",
    },
    { name: "priority", label: "Priority", type: "select", options: ["normal", "high", "urgent"] },
    { name: "needed_by", label: "Needed by", type: "date" },
    { name: "department", label: "Department" },
    { name: "justification", label: "Justification", type: "textarea", required: true },
  ];

  const filtered = requests.filter((r) =>
    [r.title, r.project_name, r.requested_by_name].join(" ").toLowerCase().includes(search.toLowerCase()),
  );

  const pending = requests.filter((r) => r.status === "submitted").length;
  const approvedValue = requests
    .filter((r) => ["approved", "paid"].includes(r.status))
    .reduce((s, r) => s + (Number(r.amount) || 0), 0);

  const submit = async (values) => {
    setSaving(true);
    const project = projects.find((p) => p.id === values.project_id);
    const created = await db.entities.Request.create({
      ...values,
      project_name: project?.name || "",
      requested_by_name: user?.full_name || user?.email,
      requested_by_email: user?.email,
      status: "submitted",
      priority: values.priority || "normal",
    });
    await db.entities.ApprovalAction.create({
      request_id: created.id,
      actor_name: user?.full_name || user?.email,
      actor_email: user?.email,
      action: "submitted",
      note: values.justification || "",
    });
    await logAction({
      user,
      action: "Submitted request",
      module: "Requests & Approvals",
      entityType: "Request",
      entityId: created.id,
      detail: `${created.title} — ${peso(created.amount)}`,
    });
    setSaving(false);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["Request"] });
  };

  const update = async (values) => {
    setSaving(true);
    const project = projects.find((p) => p.id === values.project_id);
    await db.entities.Request.update(editing.id, {
      ...values,
      project_name: project?.name || "",
    });
    await logAction({
      user,
      action: "Updated request",
      module: "Requests & Approvals",
      entityType: "Request",
      entityId: editing.id,
      detail: values.title || editing.title,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["Request"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Internal Controls"
        title="Requests & approvals"
        description="Purchase requests, reimbursements and cash advances routed through the approval chain."
      >
        <Button onClick={() => setOpen(true)} className="bg-brand hover:bg-brand-soft">
          <Plus className="mr-1.5 h-4 w-4" /> New request
        </Button>
        <ClearDataButton tables={["request", "approval_action"]} label="request" />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total requests", value: requests.length },
          { label: "Awaiting action", value: pending },
          { label: "Approved value", value: peso(approvedValue) },
          { label: "Returned / rejected", value: requests.filter((r) => ["returned", "rejected"].includes(r.status)).length },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{s.label}</p>
            <p className="num mt-1 text-lg font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel
        className="mt-4"
        title="Request queue"
        bodyClassName="p-0"
        action={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search requests" className="h-9 pl-8 sm:w-56" />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-9 sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s === "all" ? "All statuses" : s.replace(/_/g, " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      >
        {isLoading ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">Loading requests…</p>
        ) : (
          <DataTable
            rows={filtered}
            onOpen={(row) => navigate({ to: "/requests/$requestId", params: { requestId: row.id } })}
            empty={
              <EmptyState
                icon={Inbox}
                title="No requests in this view"
                description="Submit a purchase request, reimbursement or cash advance to start the approval trail."
              />
            }
            columns={[
              {
                key: "title",
                label: "Request",
                render: (r) => (
                  <div>
                    <p className="font-semibold text-slate-900">{r.title}</p>
                    <p className="text-[11px] capitalize text-slate-400">{(r.type || "").replace(/_/g, " ")}</p>
                  </div>
                ),
              },
              { key: "project_name", label: "Project", render: (r) => r.project_name || "—" },
              { key: "requested_by_name", label: "Requested by", render: (r) => r.requested_by_name || "—" },
              { key: "amount", label: "Amount", align: "right", render: (r) => <span className="num font-semibold">{peso(r.amount)}</span> },
              { key: "priority", label: "Priority", render: (r) => <StatusBadge value={r.priority} /> },
              { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
              { key: "created_date", label: "Filed", render: (r) => formatDate(r.created_date) },
              ...(isAdmin(user)
                ? [
                    {
                      key: "edit",
                      label: "",
                      render: (r) => (
                        <Button
                          variant="outline"
                          className="h-7 px-2.5 text-[11px]"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing(r);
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
        title="New request"
        description="Requests route to the approver immediately and are logged in the audit trail."
        fields={REQUEST_FIELDS}
        initialValues={{ type: "purchase_request", priority: "normal" }}
        onSubmit={submit}
        submitting={saving}
        submitLabel="Submit request"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit request"
        description="Update the request record. The approval trail is preserved."
        fields={REQUEST_FIELDS}
        initialValues={editing || {}}
        onSubmit={update}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
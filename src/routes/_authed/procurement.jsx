const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Truck, ShoppingCart } from "lucide-react";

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

export const Route = createFileRoute("/_authed/procurement")({ component: ProcurementPage });

function ProcurementPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [poOpen, setPoOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [editingPo, setEditingPo] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data: suppliers = [] } = useRecords("Supplier");
  const { data: orders = [] } = useRecords("PurchaseOrder");
  const { data: projects = [] } = useRecords("Project");

  const committed = orders
    .filter((o) => !["cancelled", "received"].includes(o.status))
    .reduce((s, o) => s + (Number(o.total_amount) || 0), 0);

  const addSupplier = async (values) => {
    setSaving(true);
    const created = await db.entities.Supplier.create({ ...values, status: values.status || "active" });
    await logAction({ user, action: "Added supplier", module: "Procurement", entityType: "Supplier", entityId: created.id, detail: created.name });
    setSaving(false);
    setSupplierOpen(false);
    qc.invalidateQueries({ queryKey: ["Supplier"] });
  };

  const addOrder = async (values) => {
    setSaving(true);
    const project = projects.find((p) => p.id === values.project_id);
    const seq = String(orders.length + 43).padStart(3, "0");
    const created = await db.entities.PurchaseOrder.create({
      ...values,
      po_number: values.po_number || `PO-2026-${seq}`,
      project_name: project?.name || "",
      status: values.status || "draft",
      requested_by: user?.full_name || user?.email,
    });
    await logAction({
      user,
      action: "Issued purchase order",
      module: "Procurement",
      entityType: "PurchaseOrder",
      entityId: created.id,
      detail: `${created.po_number} — ${created.supplier_name} — ${peso(created.total_amount)}`,
    });
    setSaving(false);
    setPoOpen(false);
    qc.invalidateQueries({ queryKey: ["PurchaseOrder"] });
  };

  const updateSupplier = async (values) => {
    setSaving(true);
    await db.entities.Supplier.update(editingSupplier.id, { ...values, status: values.status || "active" });
    await logAction({ user, action: "Updated supplier", module: "Procurement", entityType: "Supplier", entityId: editingSupplier.id, detail: values.name || editingSupplier.name });
    setSaving(false);
    setEditingSupplier(null);
    qc.invalidateQueries({ queryKey: ["Supplier"] });
  };

  const updateOrder = async (values) => {
    setSaving(true);
    const project = projects.find((p) => p.id === values.project_id);
    await db.entities.PurchaseOrder.update(editingPo.id, {
      ...values,
      project_name: project?.name || "",
    });
    await logAction({
      user,
      action: "Updated purchase order",
      module: "Procurement",
      entityType: "PurchaseOrder",
      entityId: editingPo.id,
      detail: `${values.po_number || editingPo.po_number} — ${values.supplier_name || editingPo.supplier_name}`,
    });
    setSaving(false);
    setEditingPo(null);
    qc.invalidateQueries({ queryKey: ["PurchaseOrder"] });
  };

  const updatePoStatus = async (po, status) => {
    await db.entities.PurchaseOrder.update(po.id, { status });
    await logAction({
      user,
      action: `Purchase order ${status.replace(/_/g, " ")}`,
      module: "Procurement",
      entityType: "PurchaseOrder",
      entityId: po.id,
      detail: `${po.po_number} — ${po.supplier_name}`,
    });
    qc.invalidateQueries({ queryKey: ["PurchaseOrder"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Construction Operations"
        title="Procurement"
        description="Supplier accreditation and the full purchase order register."
      >
        <Button variant="outline" onClick={() => setSupplierOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Supplier
        </Button>
        <Button onClick={() => setPoOpen(true)} className="bg-brand hover:bg-brand-soft">
          <Plus className="mr-1.5 h-4 w-4" /> Purchase order
        </Button>
        <ClearDataButton tables={["supplier", "purchase_order"]} label="procurement" />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Accredited suppliers", value: suppliers.filter((s) => s.status === "active").length },
          { label: "Open POs", value: orders.filter((o) => !["cancelled", "received"].includes(o.status)).length },
          { label: "Committed value", value: peso(committed) },
          { label: "Blacklisted", value: suppliers.filter((s) => s.status === "blacklisted").length },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{s.label}</p>
            <p className="num mt-1 text-lg font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel className="mt-4" title="Purchase orders" bodyClassName="p-0">
        <DataTable
          rows={orders}
          empty={
            <div className="flex flex-col items-center px-5 py-12 text-center">
              <ShoppingCart className="mb-2 h-6 w-6 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">No purchase orders yet</p>
              <p className="text-xs text-slate-400">Issue the first PO to begin committing project budget.</p>
            </div>
          }
          columns={[
            { key: "po_number", label: "PO number", render: (o) => <span className="font-semibold text-slate-900">{o.po_number}</span> },
            { key: "supplier_name", label: "Supplier" },
            { key: "project_name", label: "Project", render: (o) => o.project_name || "—" },
            { key: "total_amount", label: "Amount", align: "right", render: (o) => <span className="num font-semibold">{peso(o.total_amount)}</span> },
            { key: "expected_delivery", label: "Delivery", render: (o) => formatDate(o.expected_delivery) },
            { key: "status", label: "Status", render: (o) => <StatusBadge value={o.status} /> },
            ...(isAdmin(user)
              ? [
                  {
                    key: "edit",
                    label: "",
                    render: (o) => (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={(e) => { e.stopPropagation(); setEditingPo(o); }}>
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
              render: (o) => (
                <div className="flex justify-end gap-1">
                  {o.status === "draft" ? (
                    <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => updatePoStatus(o, "sent")}>
                      Send
                    </Button>
                  ) : null}
                  {["sent", "partially_received"].includes(o.status) ? (
                    <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => updatePoStatus(o, "received")}>
                      Receive
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </Panel>

      <Panel className="mt-4" title="Supplier accreditation" bodyClassName="p-0">
        <DataTable
          rows={suppliers}
          empty={<p className="px-5 py-8 text-center text-xs text-slate-400">No suppliers accredited yet.</p>}
          columns={[
            {
              key: "name",
              label: "Supplier",
              render: (s) => (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <Truck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <p className="text-[11px] text-slate-400">{s.contact_person || "—"}</p>
                  </div>
                </div>
              ),
            },
            { key: "category", label: "Category", render: (s) => s.category || "—" },
            { key: "phone", label: "Contact", render: (s) => s.phone || s.email || "—" },
            { key: "rating", label: "Rating", align: "right", render: (s) => (s.rating ? `${s.rating} / 5` : "—") },
            { key: "status", label: "Status", render: (s) => <StatusBadge value={s.status} /> },
            ...(isAdmin(user)
              ? [
                  {
                    key: "edit",
                    label: "",
                    render: (s) => (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={(e) => { e.stopPropagation(); setEditingSupplier(s); }}>
                        Edit
                      </Button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Panel>

      <FormDialog
        open={supplierOpen}
        onOpenChange={setSupplierOpen}
        title="Accredit supplier"
        description="Suppliers must be accredited before a purchase order can be issued."
        fields={[
          { name: "name", label: "Supplier name", required: true, span: 2 },
          { name: "contact_person", label: "Contact person" },
          { name: "phone", label: "Mobile number", placeholder: "+63 917 000 0000" },
          { name: "email", label: "Email" },
          { name: "category", label: "Supply category", placeholder: "e.g. Structural steel" },
          { name: "address", label: "Address", span: 2 },
          { name: "status", label: "Status", type: "select", options: ["active", "inactive", "blacklisted"] },
          { name: "rating", label: "Performance rating (1-5)", type: "number" },
          { name: "notes", label: "Notes", type: "textarea" },
        ]}
        initialValues={{ status: "active", rating: 4 }}
        onSubmit={addSupplier}
        submitting={saving}
        submitLabel="Save supplier"
      />

      <FormDialog
        open={poOpen}
        onOpenChange={setPoOpen}
        title="New purchase order"
        description="Commits project budget and becomes visible in the audit trail."
        fields={[
          { name: "po_number", label: "PO number", placeholder: "Auto-generated if left blank" },
          { name: "supplier_name", label: "Supplier", type: "select", options: suppliers.map((s) => ({ value: s.name, label: s.name })), required: true },
          { name: "project_id", label: "Project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })) },
          { name: "total_amount", label: "Total amount (PHP)", type: "number", required: true },
          { name: "order_date", label: "Order date", type: "date" },
          { name: "expected_delivery", label: "Expected delivery", type: "date" },
          { name: "status", label: "Status", type: "select", options: ["draft", "sent"] },
          { name: "description", label: "Items / scope", type: "textarea" },
          { name: "notes", label: "Notes", type: "textarea" },
        ]}
        initialValues={{ status: "draft" }}
        onSubmit={addOrder}
        submitting={saving}
        submitLabel="Create PO"
      />

      <FormDialog
        open={!!editingSupplier}
        onOpenChange={(o) => !o && setEditingSupplier(null)}
        title="Edit supplier"
        description="Update the supplier accreditation record."
        fields={[
          { name: "name", label: "Supplier name", required: true, span: 2 },
          { name: "contact_person", label: "Contact person" },
          { name: "phone", label: "Mobile number", placeholder: "+63 917 000 0000" },
          { name: "email", label: "Email" },
          { name: "category", label: "Supply category", placeholder: "e.g. Structural steel" },
          { name: "address", label: "Address", span: 2 },
          { name: "status", label: "Status", type: "select", options: ["active", "inactive", "blacklisted"] },
          { name: "rating", label: "Performance rating (1-5)", type: "number" },
          { name: "notes", label: "Notes", type: "textarea" },
        ]}
        initialValues={editingSupplier || {}}
        onSubmit={updateSupplier}
        submitting={saving}
        submitLabel="Save changes"
      />

      <FormDialog
        open={!!editingPo}
        onOpenChange={(o) => !o && setEditingPo(null)}
        title="Edit purchase order"
        description="Update the PO record. Status changes through the Send / Receive buttons stay available."
        fields={[
          { name: "po_number", label: "PO number" },
          { name: "supplier_name", label: "Supplier", type: "select", options: suppliers.map((s) => ({ value: s.name, label: s.name })), required: true },
          { name: "project_id", label: "Project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })) },
          { name: "total_amount", label: "Total amount (PHP)", type: "number", required: true },
          { name: "order_date", label: "Order date", type: "date" },
          { name: "expected_delivery", label: "Expected delivery", type: "date" },
          { name: "status", label: "Status", type: "select", options: ["draft", "sent", "partially_received", "received", "cancelled"] },
          { name: "description", label: "Items / scope", type: "textarea" },
          { name: "notes", label: "Notes", type: "textarea" },
        ]}
        initialValues={editingPo || {}}
        onSubmit={updateOrder}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, PackageSearch, Wrench, AlertTriangle } from "lucide-react";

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

export const Route = createFileRoute("/_authed/inventory")({ component: InventoryPage });

function InventoryPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [itemOpen, setItemOpen] = useState(false);
  const [equipOpen, setEquipOpen] = useState(false);
  const [adjust, setAdjust] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [editingEquip, setEditingEquip] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data: items = [] } = useRecords("InventoryItem");
  const { data: equipment = [] } = useRecords("Equipment");
  const { data: projects = [] } = useRecords("Project");

  const lowStock = items.filter((i) => Number(i.quantity) <= Number(i.reorder_level || 0));
  const stockValue = items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unit_cost) || 0), 0);

  const addItem = async (values) => {
    setSaving(true);
    const created = await db.entities.InventoryItem.create(values);
    await logAction({ user, action: "Added inventory item", module: "Inventory", entityType: "InventoryItem", entityId: created.id, detail: created.name });
    setSaving(false);
    setItemOpen(false);
    qc.invalidateQueries({ queryKey: ["InventoryItem"] });
  };

  const updateItem = async (values) => {
    setSaving(true);
    await db.entities.InventoryItem.update(editingItem.id, values);
    await logAction({ user, action: "Updated inventory item", module: "Inventory", entityType: "InventoryItem", entityId: editingItem.id, detail: values.name || editingItem.name });
    setSaving(false);
    setEditingItem(null);
    qc.invalidateQueries({ queryKey: ["InventoryItem"] });
  };

  const addEquipment = async (values) => {
    setSaving(true);
    const created = await db.entities.Equipment.create(values);
    await logAction({ user, action: "Registered equipment", module: "Inventory", entityType: "Equipment", entityId: created.id, detail: created.name });
    setSaving(false);
    setEquipOpen(false);
    qc.invalidateQueries({ queryKey: ["Equipment"] });
  };

  const updateEquipment = async (values) => {
    setSaving(true);
    await db.entities.Equipment.update(editingEquip.id, values);
    await logAction({ user, action: "Updated equipment", module: "Equipment", entityType: "Equipment", entityId: editingEquip.id, detail: values.name || editingEquip.name });
    setSaving(false);
    setEditingEquip(null);
    qc.invalidateQueries({ queryKey: ["Equipment"] });
  };

  const applyAdjustment = async ({ quantity, note }) => {
    setSaving(true);
    const next = (Number(adjust.quantity) || 0) + Number(quantity);
    await db.entities.InventoryItem.update(adjust.id, {
      quantity: next,
      notes: note ? `${adjust.notes ? `${adjust.notes} · ` : ""}${note}` : adjust.notes,
    });
    await logAction({
      user,
      action: "Adjusted stock",
      module: "Inventory",
      entityType: "InventoryItem",
      entityId: adjust.id,
      detail: `${adjust.name}: ${quantity > 0 ? "+" : ""}${quantity} ${adjust.unit || "units"} (new balance ${next})`,
    });
    setSaving(false);
    setAdjust(null);
    qc.invalidateQueries({ queryKey: ["InventoryItem"] });
  };

  const changeEquipStatus = async (eq, status) => {
    await db.entities.Equipment.update(eq.id, { status });
    await logAction({
      user,
      action: `Equipment marked ${status}`,
      module: "Equipment",
      entityType: "Equipment",
      entityId: eq.id,
      detail: `${eq.name} (${eq.asset_code || "no code"})`,
    });
    qc.invalidateQueries({ queryKey: ["Equipment"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Construction Operations"
        title="Inventory & equipment"
        description="Material balances by site and the status of every company asset."
      >
        <Button variant="outline" onClick={() => setEquipOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Equipment
        </Button>
        <Button onClick={() => setItemOpen(true)} className="bg-brand hover:bg-brand-soft">
          <Plus className="mr-1.5 h-4 w-4" /> Material
        </Button>
        <ClearDataButton tables={["inventory_item", "equipment"]} label="inventory" />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Stock lines", value: items.length },
          { label: "Stock value", value: peso(stockValue) },
          { label: "Below reorder", value: lowStock.length },
          { label: "Equipment in use", value: equipment.filter((e) => e.status === "in_use").length },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{s.label}</p>
            <p className="num mt-1 text-lg font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      {lowStock.length ? (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="text-xs leading-relaxed text-amber-800">
            <span className="font-semibold">{lowStock.length} item(s) at or below reorder level:</span>{" "}
            {lowStock.map((i) => i.name).join(", ")}. Raise a material requisition before the next pour.
          </p>
        </div>
      ) : null}

      <Panel className="mt-4" title="Material inventory" bodyClassName="p-0">
        <DataTable
          rows={items}
          empty={
            <div className="flex flex-col items-center px-5 py-12 text-center">
              <PackageSearch className="mb-2 h-6 w-6 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">No material recorded</p>
              <p className="text-xs text-slate-400">Add stock lines to track balances per site.</p>
            </div>
          }
          columns={[
            {
              key: "name",
              label: "Item",
              render: (i) => (
                <div>
                  <p className="font-semibold text-slate-900">{i.name}</p>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">{i.sku || i.category}</p>
                </div>
              ),
            },
            { key: "location", label: "Location", render: (i) => i.location || "—" },
            {
              key: "quantity",
              label: "On hand",
              align: "right",
              render: (i) => (
                <span className={`num font-semibold ${Number(i.quantity) <= Number(i.reorder_level || 0) ? "text-rose-600" : "text-slate-800"}`}>
                  {i.quantity} {i.unit || ""}
                </span>
              ),
            },
            { key: "reorder_level", label: "Reorder at", align: "right" },
            { key: "unit_cost", label: "Unit cost", align: "right", render: (i) => <span className="num">{peso(i.unit_cost)}</span> },
            ...(isAdmin(user)
              ? [
                  {
                    key: "edit",
                    label: "",
                    render: (i) => (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={(e) => { e.stopPropagation(); setEditingItem(i); }}>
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
              render: (i) => (
                <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => setAdjust(i)}>
                  Adjust
                </Button>
              ),
            },
          ]}
        />
      </Panel>

      <Panel className="mt-4" title="Equipment register" bodyClassName="p-0">
        <DataTable
          rows={equipment}
          empty={<p className="px-5 py-8 text-center text-xs text-slate-400">No equipment registered yet.</p>}
          columns={[
            {
              key: "name",
              label: "Asset",
              render: (e) => (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <Wrench className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{e.name}</p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">{e.asset_code || e.type || "—"}</p>
                  </div>
                </div>
              ),
            },
            { key: "operator", label: "Operator", render: (e) => e.operator || "—" },
            { key: "next_maintenance", label: "Next service", render: (e) => formatDate(e.next_maintenance) },
            { key: "status", label: "Status", render: (e) => <StatusBadge value={e.status} /> },
            ...(isAdmin(user)
              ? [
                  {
                    key: "edit",
                    label: "",
                    render: (eq) => (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={(ev) => { ev.stopPropagation(); setEditingEquip(eq); }}>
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
                  {e.status !== "maintenance" ? (
                    <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => changeEquipStatus(e, "maintenance")}>
                      Service
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => changeEquipStatus(e, "available")}>
                      Release
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Panel>

      <FormDialog
        open={itemOpen}
        onOpenChange={setItemOpen}
        title="Add material"
        fields={[
          { name: "name", label: "Item name", required: true, span: 2 },
          { name: "sku", label: "SKU / code" },
          {
            name: "category",
            label: "Category",
            type: "select",
            options: ["cement", "steel", "aggregates", "lumber", "electrical", "plumbing", "consumables", "tools"],
          },
          { name: "unit", label: "Unit", placeholder: "bags, pcs, cu.m" },
          { name: "quantity", label: "Quantity on hand", type: "number", required: true },
          { name: "reorder_level", label: "Reorder level", type: "number" },
          { name: "unit_cost", label: "Unit cost (PHP)", type: "number" },
          { name: "location", label: "Storage location" },
          { name: "project_id", label: "Project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })) },
        ]}
        initialValues={{ category: "consumables" }}
        onSubmit={addItem}
        submitting={saving}
        submitLabel="Add material"
      />

      <FormDialog
        open={equipOpen}
        onOpenChange={setEquipOpen}
        title="Register equipment"
        fields={[
          { name: "name", label: "Equipment name", required: true, span: 2 },
          { name: "asset_code", label: "Asset code" },
          { name: "type", label: "Type", placeholder: "Backhoe, crane, mixer" },
          { name: "status", label: "Status", type: "select", options: ["available", "in_use", "maintenance", "broken"] },
          { name: "operator", label: "Assigned operator" },
          { name: "last_maintenance", label: "Last service", type: "date" },
          { name: "next_maintenance", label: "Next service", type: "date" },
          { name: "daily_rate", label: "Daily rate (PHP)", type: "number" },
          { name: "project_id", label: "Project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })) },
        ]}
        initialValues={{ status: "available" }}
        onSubmit={addEquipment}
        submitting={saving}
        submitLabel="Register"
      />

      <FormDialog
        open={!!editingItem}
        onOpenChange={(o) => !o && setEditingItem(null)}
        title="Edit material"
        description="Update the stock line record."
        fields={[
          { name: "name", label: "Item name", required: true, span: 2 },
          { name: "sku", label: "SKU / code" },
          {
            name: "category",
            label: "Category",
            type: "select",
            options: ["cement", "steel", "aggregates", "lumber", "electrical", "plumbing", "consumables", "tools"],
          },
          { name: "unit", label: "Unit", placeholder: "bags, pcs, cu.m" },
          { name: "quantity", label: "Quantity on hand", type: "number", required: true },
          { name: "reorder_level", label: "Reorder level", type: "number" },
          { name: "unit_cost", label: "Unit cost (PHP)", type: "number" },
          { name: "location", label: "Storage location" },
          { name: "project_id", label: "Project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })) },
        ]}
        initialValues={editingItem || {}}
        onSubmit={updateItem}
        submitting={saving}
        submitLabel="Save changes"
      />

      <FormDialog
        open={!!editingEquip}
        onOpenChange={(o) => !o && setEditingEquip(null)}
        title="Edit equipment"
        description="Update the asset record."
        fields={[
          { name: "name", label: "Equipment name", required: true, span: 2 },
          { name: "asset_code", label: "Asset code" },
          { name: "type", label: "Type", placeholder: "Backhoe, crane, mixer" },
          { name: "status", label: "Status", type: "select", options: ["available", "in_use", "maintenance", "broken"] },
          { name: "operator", label: "Assigned operator" },
          { name: "last_maintenance", label: "Last service", type: "date" },
          { name: "next_maintenance", label: "Next service", type: "date" },
          { name: "daily_rate", label: "Daily rate (PHP)", type: "number" },
          { name: "project_id", label: "Project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })) },
        ]}
        initialValues={editingEquip || {}}
        onSubmit={updateEquipment}
        submitting={saving}
        submitLabel="Save changes"
      />

      <FormDialog
        open={!!adjust}
        onOpenChange={(o) => !o && setAdjust(null)}
        title={adjust ? `Adjust stock — ${adjust.name}` : "Adjust stock"}
        description={adjust ? `Current balance: ${adjust.quantity} ${adjust.unit || "units"}` : ""}
        fields={[
          { name: "quantity", label: "Movement (use negative to issue)", type: "number", required: true, hint: "e.g. 50 received, -20 issued" },
          { name: "note", label: "Reference", type: "textarea", placeholder: "DR number, requisition slip, site" },
        ]}
        onSubmit={applyAdjustment}
        submitting={saving}
        submitLabel="Post adjustment"
      />
    </>
  );
}
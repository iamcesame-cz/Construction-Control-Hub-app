import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search, ShieldAlert, ScrollText } from "lucide-react";
import { useRecords } from "@/lib/useRecords";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/roles";
import { formatDateTime } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import Panel from "@/components/Panel";
import DataTable from "@/components/DataTable";
import EmptyState from "@/components/EmptyState";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authed/audit-logs")({ component: AuditLogsPage });

const MODULES = ["all", "Projects", "Requests & Approvals", "Procurement", "Finance", "Inventory", "Equipment", "Internal Audit", "Documents", "Communication", "Employees & Access"];

function AuditLogsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [module, setModule] = useState("all");
  const { data: logs = [], isLoading } = useRecords("AuditLog", module === "all" ? null : { module }, { limit: 300 });

  if (!isAdmin(user)) {
    return (
      <>
        <PageHeader eyebrow="Security" title="System audit logs" />
        <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-16 text-center shadow-sm">
          <ShieldAlert className="mb-3 h-7 w-7 text-rose-500" />
          <p className="text-sm font-semibold text-slate-800">Restricted record</p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            The system audit trail is readable only by the system administrator. Internal audit receives its evidence through the audit
            control center.
          </p>
        </div>
      </>
    );
  }

  const filtered = logs.filter((l) =>
    [l.actor_name, l.action, l.detail, l.entity_type].join(" ").toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      <PageHeader
        eyebrow="Security"
        title="System audit logs"
        description="Append-only record of every significant action taken in the workspace."
      >
        <ClearDataButton tables={["audit_log"]} label="log" />
      </PageHeader>

      <Panel
        title={`${filtered.length} entr${filtered.length === 1 ? "y" : "ies"}`}
        bodyClassName="p-0"
        action={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search log" className="h-9 pl-8 sm:w-56" />
            </div>
            <Select value={module} onValueChange={setModule}>
              <SelectTrigger className="h-9 sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODULES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m === "all" ? "All modules" : m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      >
        {isLoading ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">Loading audit trail…</p>
        ) : (
          <DataTable
            rows={filtered}
            empty={
              <EmptyState
                icon={ScrollText}
                title="No log entries"
                description="Actions such as approvals, document access and stock adjustments are written here automatically."
              />
            }
            columns={[
              { key: "created_date", label: "Timestamp", render: (l) => <span className="num text-[11px] text-slate-500">{formatDateTime(l.created_date)}</span> },
              {
                key: "actor_name",
                label: "Actor",
                render: (l) => (
                  <div>
                    <p className="font-semibold text-slate-900">{l.actor_name || l.actor_email}</p>
                    <p className="text-[11px] text-slate-400">{l.job_role || l.actor_email}</p>
                  </div>
                ),
              },
              { key: "action", label: "Action", render: (l) => <span className="text-[13px] font-medium text-slate-800">{l.action}</span> },
              { key: "module", label: "Module", render: (l) => <span className="text-[11px] uppercase tracking-wide text-slate-400">{l.module}</span> },
              { key: "detail", label: "Detail", render: (l) => <span className="text-xs text-slate-500">{l.detail || "—"}</span> },
            ]}
          />
        )}
      </Panel>
    </>
  );
}
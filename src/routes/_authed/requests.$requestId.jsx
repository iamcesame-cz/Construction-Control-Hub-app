const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, XCircle, RotateCcw, BadgeCheck } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { logAction } from "@/lib/auditLog";
import { canApprove } from "@/lib/roles";
import { pesoExact, formatDate, formatDateTime } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import StatusBadge from "@/components/StatusBadge";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/requests/$requestId")({ component: RequestDetail });

const DECISIONS = {
  approved: { label: "Approve request", icon: CheckCircle2, tone: "bg-emerald-600 hover:bg-emerald-700" },
  rejected: { label: "Reject request", icon: XCircle, tone: "bg-rose-600 hover:bg-rose-700" },
  returned: { label: "Return for revision", icon: RotateCcw, tone: "bg-amber-600 hover:bg-amber-700" },
  paid: { label: "Mark as paid", icon: BadgeCheck, tone: "bg-brand hover:bg-brand-soft" },
};

function RequestDetail() {
  const { requestId } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [decision, setDecision] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data: request, isLoading } = useQuery({
    queryKey: ["Request", requestId],
    queryFn: () => db.entities.Request.get(requestId),
  });
  const { data: trail = [] } = useQuery({
    queryKey: ["ApprovalAction", requestId],
    queryFn: async () => {
      const res = await db.entities.ApprovalAction.filter({ request_id: requestId }, { sort: "created_date", limit: 100 });
      return Array.isArray(res) ? res : res.items || [];
    },
  });

  if (isLoading) return <p className="py-16 text-center text-sm text-slate-400">Loading request…</p>;
  if (!request) return <p className="py-16 text-center text-sm text-slate-400">Request not found.</p>;

  const canAct = canApprove(user) && request.status === "submitted";
  const canPay = canApprove(user) && request.status === "approved";

  const submitDecision = async ({ note }) => {
    setSaving(true);
    await db.entities.Request.update(requestId, {
      status: decision,
      decided_by: user?.full_name || user?.email,
      decided_date: new Date().toISOString(),
      decision_note: note || "",
    });
    await db.entities.ApprovalAction.create({
      request_id: requestId,
      actor_name: user?.full_name || user?.email,
      actor_email: user?.email,
      action: decision,
      note: note || "",
    });
    await logAction({
      user,
      action: `Request ${decision}`,
      module: "Requests & Approvals",
      entityType: "Request",
      entityId: requestId,
      detail: `${request.title} — ${pesoExact(request.amount)}`,
    });
    setSaving(false);
    setDecision(null);
    qc.invalidateQueries({ queryKey: ["Request"] });
    qc.invalidateQueries({ queryKey: ["ApprovalAction", requestId] });
  };

  return (
    <>
      <Link to="/requests" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Request queue
      </Link>

      <PageHeader eyebrow={(request.type || "").replace(/_/g, " ")} title={request.title}>
        <StatusBadge value={request.status} className="text-[11px]" />
        <StatusBadge value={request.priority} className="text-[11px]" />
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Panel title="Request details">
            <p className="num text-3xl font-bold tracking-tight text-slate-900">{pesoExact(request.amount)}</p>
            <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              {[
                ["Project", request.project_name || "—"],
                ["Department", request.department || "—"],
                ["Requested by", request.requested_by_name || "—"],
                ["Needed by", formatDate(request.needed_by)],
                ["Filed", formatDate(request.created_date)],
                ["Decided by", request.decided_by || "Pending"],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
                  <p className="mt-0.5 text-sm text-slate-800">{value}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Justification</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">{request.justification || "No justification provided."}</p>
            </div>
            {request.decision_note ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Approver remarks</p>
                <p className="mt-1 text-sm text-slate-700">{request.decision_note}</p>
              </div>
            ) : null}
          </Panel>

          <Panel title="Approval trail" description="Every action is timestamped and cannot be edited.">
            {trail.length === 0 ? (
              <p className="text-xs text-slate-400">No actions recorded yet.</p>
            ) : (
              <ol className="relative space-y-5 border-l border-slate-200 pl-4">
                {trail.map((t) => (
                  <li key={t.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-brand-blue ring-4 ring-white" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={t.action} />
                      <span className="text-[11px] text-slate-400">{formatDateTime(t.created_date)}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{t.actor_name || t.actor_email}</p>
                    {t.note ? <p className="text-xs leading-relaxed text-slate-500">{t.note}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Action center">
            {canAct || canPay ? (
              <div className="space-y-2">
                {canAct
                  ? ["approved", "returned", "rejected"].map((key) => {
                      const Icon = DECISIONS[key].icon;
                      return (
                        <Button key={key} onClick={() => setDecision(key)} className={`w-full justify-start gap-2 ${DECISIONS[key].tone}`}>
                          <Icon className="h-4 w-4" /> {DECISIONS[key].label}
                        </Button>
                      );
                    })
                  : null}
                {canPay ? (
                  <Button onClick={() => setDecision("paid")} className="w-full justify-start gap-2 bg-brand hover:bg-brand-soft">
                    <BadgeCheck className="h-4 w-4" /> Mark as paid
                  </Button>
                ) : null}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-slate-500">
                {request.status === "submitted"
                  ? "Awaiting a designated approver. Your role cannot act on this request."
                  : `This request is ${request.status}. No further action is required.`}
              </p>
            )}
          </Panel>

          <Panel title="Segregation of duties">
            <p className="text-xs leading-relaxed text-slate-500">
              Requesters cannot approve their own requests. Approvals, payments and audit verification are logged separately in the
              system audit trail.
            </p>
          </Panel>
        </div>
      </div>

      <FormDialog
        open={!!decision}
        onOpenChange={(o) => !o && setDecision(null)}
        title={decision ? DECISIONS[decision].label : ""}
        description="Your remark is recorded permanently in the approval trail."
        fields={[{ name: "note", label: "Remarks", type: "textarea", required: decision === "rejected" }]}
        onSubmit={submitDecision}
        submitting={saving}
        submitLabel="Confirm"
      />
    </>
  );
}
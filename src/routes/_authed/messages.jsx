const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Hash, Send, Plus, MessagesSquare } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { relativeTime } from "@/lib/format";
import { logAction } from "@/lib/auditLog";
import { isAdmin } from "@/lib/roles";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/messages")({ component: MessagesPage });

function MessagesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [channelOpen, setChannelOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const endRef = useRef(null);

  const { data: channels = [] } = useRecords("Channel");
  const { data: projects = [] } = useRecords("Project");
  const channelId = activeId || channels[0]?.id;

  const { data: messages = [] } = useQuery({
    queryKey: ["Message", channelId],
    enabled: !!channelId,
    queryFn: async () => {
      const res = await db.entities.Message.filter({ channel_id: channelId }, { sort: "created_date", limit: 200 });
      return Array.isArray(res) ? res : res.items || [];
    },
  });

  useEffect(() => {
    if (!channelId) return;
    const unsubscribe = db.entities.Message.subscribe((event) => {
      if (event?.data?.channel_id === channelId) {
        qc.invalidateQueries({ queryKey: ["Message", channelId] });
      }
    });
    return unsubscribe;
  }, [channelId, qc]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = async () => {
    if (!draft.trim() || !channelId) return;
    setSending(true);
    const body = draft.trim();
    setDraft("");
    await db.entities.Message.create({
      channel_id: channelId,
      channel_name: channels.find((c) => c.id === channelId)?.name || "",
      author_name: user?.full_name || user?.email,
      author_email: user?.email,
      body,
    });
    qc.invalidateQueries({ queryKey: ["Message", channelId] });
    setSending(false);
  };

  const createChannel = async (values) => {
    setSaving(true);
    const project = projects.find((p) => p.id === values.project_id);
    await db.entities.Channel.create({ ...values, project_id: values.project_id || "" });
    await logAction({
      user,
      action: "Created channel",
      module: "Communication",
      entityType: "Channel",
      entityId: project?.id || "",
      detail: values.name,
    });
    setSaving(false);
    setChannelOpen(false);
    qc.invalidateQueries({ queryKey: ["Channel"] });
  };

  const active = channels.find((c) => c.id === channelId);

  const updateChannel = async (values) => {
    setSaving(true);
    await db.entities.Channel.update(editing.id, { ...values, project_id: values.project_id || "" });
    await logAction({
      user,
      action: "Updated channel",
      module: "Communication",
      entityType: "Channel",
      entityId: editing.id,
      detail: values.name || editing.name,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["Channel"] });
  };

  return (
    <>
      <PageHeader
        eyebrow="Company Workspace"
        title="Communication"
        description="Official company channels — replacing group chats with a permanent, auditable record."
      >
        <Button variant="outline" onClick={() => setChannelOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> New channel
        </Button>
        <ClearDataButton tables={["channel", "message"]} label="communication" />
      </PageHeader>

      {channels.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center">
          <MessagesSquare className="mb-3 h-6 w-6 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">No channels yet</p>
          <p className="mt-1 text-xs text-slate-400">Create the first company or project channel to start the official record.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm">
            <p className="hidden px-2 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 lg:block">Channels</p>
            <div className="flex gap-1 overflow-x-auto lg:block lg:space-y-0.5">
              {channels.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={cn(
                    "flex w-full shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors lg:shrink",
                    c.id === channelId ? "bg-brand text-white" : "text-slate-600 hover:bg-slate-50",
                  )}
                >
                  <Hash className={cn("h-3.5 w-3.5", c.id === channelId ? "text-brand-blue" : "text-slate-400")} />
                  <span className="truncate">{c.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex h-[calc(100vh-260px)] min-h-[420px] flex-col rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <div>
                <p className="font-heading text-sm font-bold text-slate-900">#{active?.name}</p>
                <p className="text-[11px] text-slate-400">{active?.description || "Company channel"}</p>
              </div>
              {isAdmin(user) && active ? (
                <Button variant="outline" className="h-7 px-2.5 text-[11px]" onClick={() => setEditing(active)}>
                  Edit
                </Button>
              ) : null}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {messages.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">No messages yet. Start the conversation.</p>
              ) : (
                messages.map((m) => {
                  const mine = m.author_email === user?.email;
                  return (
                    <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                      <div className={cn("max-w-[80%] rounded-2xl px-4 py-2.5", mine ? "bg-brand text-white" : "bg-slate-100 text-slate-800")}>
                        {!mine ? <p className="mb-0.5 text-[11px] font-semibold text-slate-500">{m.author_name || m.author_email}</p> : null}
                        <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{m.body}</p>
                        <p className={cn("mt-1 text-[10px]", mine ? "text-white/50" : "text-slate-400")}>{relativeTime(m.created_date)}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            <div className="border-t border-slate-100 p-3">
              <div className="flex items-end gap-2">
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  placeholder={`Message #${active?.name || ""}`}
                  rows={2}
                  className="min-h-[44px] resize-none"
                />
                <Button onClick={send} disabled={sending || !draft.trim()} className="h-11 bg-brand px-4 hover:bg-brand-soft">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <FormDialog
        open={channelOpen}
        onOpenChange={setChannelOpen}
        title="New channel"
        fields={[
          { name: "name", label: "Channel name", required: true, span: 2, placeholder: "site-tower-b, finance-team" },
          { name: "type", label: "Type", type: "select", options: ["company", "department", "project"] },
          { name: "project_id", label: "Linked project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })) },
          { name: "description", label: "Purpose", type: "textarea" },
        ]}
        initialValues={{ type: "company" }}
        onSubmit={createChannel}
        submitting={saving}
        submitLabel="Create channel"
      />

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit channel"
        description="Update the channel record. Messages are preserved."
        fields={[
          { name: "name", label: "Channel name", required: true, span: 2, placeholder: "site-tower-b, finance-team" },
          { name: "type", label: "Type", type: "select", options: ["company", "department", "project"] },
          { name: "project_id", label: "Linked project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })) },
          { name: "description", label: "Purpose", type: "textarea" },
        ]}
        initialValues={editing || {}}
        onSubmit={updateChannel}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
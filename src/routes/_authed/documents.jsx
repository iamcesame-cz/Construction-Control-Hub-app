const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, FileText, Download, FolderLock } from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import { useRecords } from "@/lib/useRecords";
import { logAction } from "@/lib/auditLog";
import { isAdmin } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import ClearDataButton from "@/components/ClearDataButton";
import Panel from "@/components/Panel";
import StatusBadge from "@/components/StatusBadge";
import FormDialog from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authed/documents")({ component: DocumentsPage });

const CATEGORIES = ["contract", "drawing", "permit", "policy", "financial", "audit", "hr", "other"];

function DocumentsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [category, setCategory] = useState("all");
  const [form, setForm] = useState({ title: "", category: "contract", confidentiality: "internal", project_id: "", version: "v1" });

  const { data: documents = [] } = useRecords("Document");
  const { data: projects = [] } = useRecords("Project");

  const filtered = category === "all" ? documents : documents.filter((d) => d.category === category);

  const upload = async (e) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setSaving(true);
    const { file_uri } = await db.integrations.Core.UploadPrivateFile({ file });
    const project = projects.find((p) => p.id === form.project_id);
    const created = await db.entities.Document.create({
      title: form.title || file.name,
      category: form.category,
      confidentiality: form.confidentiality,
      project_id: form.project_id,
      project_name: project?.name || "",
      version: form.version,
      file_uri,
      file_name: file.name,
      uploaded_by: user?.full_name || user?.email,
    });
    await logAction({
      user,
      action: "Uploaded document",
      module: "Documents",
      entityType: "Document",
      entityId: created.id,
      detail: `${created.title} (${created.confidentiality})`,
    });
    setSaving(false);
    setOpen(false);
    setForm({ title: "", category: "contract", confidentiality: "internal", project_id: "", version: "v1" });
    qc.invalidateQueries({ queryKey: ["Document"] });
  };

  const update = async (values) => {
    setSaving(true);
    const project = projects.find((p) => p.id === values.project_id);
    await db.entities.Document.update(editing.id, {
      title: values.title,
      category: values.category,
      confidentiality: values.confidentiality,
      project_id: values.project_id || "",
      project_name: project?.name || "",
      version: values.version,
    });
    await logAction({
      user,
      action: "Updated document",
      module: "Documents",
      entityType: "Document",
      entityId: editing.id,
      detail: values.title || editing.title,
    });
    setSaving(false);
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["Document"] });
  };

  const download = async (doc) => {
    if (!doc.file_uri) return;
    const { signed_url } = await db.integrations.Core.CreateFileSignedUrl({ file_uri: doc.file_uri });
    window.open(signed_url, "_blank", "noopener");
    await logAction({
      user,
      action: "Opened document",
      module: "Documents",
      entityType: "Document",
      entityId: doc.id,
      detail: doc.title,
    });
  };

  return (
    <>
      <PageHeader
        eyebrow="Company Workspace"
        title="Document management"
        description="Contracts, drawings, permits and audit evidence — stored privately with access controlled by account."
      >
        <Button onClick={() => setOpen(true)} className="bg-brand hover:bg-brand-soft">
          <Plus className="mr-1.5 h-4 w-4" /> Upload document
        </Button>
        <ClearDataButton tables={["document"]} label="document" />
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {["all", ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold capitalize transition-colors ${
              category === c ? "bg-brand text-white" : "bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-800"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <Panel title={`${filtered.length} document(s)`} bodyClassName="p-0">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <FolderLock className="mb-2 h-6 w-6 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">No documents in this view</p>
            <p className="text-xs text-slate-400">Upload contracts, approved drawings or audit evidence to centralise records.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{d.title}</p>
                  <p className="truncate text-[11px] text-slate-400">
                    {d.file_name || "file"} · {d.project_name || "Company-wide"} · {d.version || "v1"} · {formatDate(d.created_date)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge value={d.category} />
                  <StatusBadge value={d.confidentiality} />
                  {isAdmin(user) ? (
                    <Button size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => setEditing(d)}>
                      Edit
                    </Button>
                  ) : null}
                  <Button size="sm" variant="ghost" className="h-8 gap-1.5 text-[11px]" onClick={() => download(d)}>
                    <Download className="h-3.5 w-3.5" /> Open
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">Upload document</DialogTitle>
            <DialogDescription>Files are stored privately and opened with a time-limited secure link.</DialogDescription>
          </DialogHeader>
          <form onSubmit={upload} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">File</Label>
              <Input ref={fileRef} type="file" required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Defaults to file name" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} className="capitalize">
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Classification</Label>
                <Select value={form.confidentiality} onValueChange={(v) => setForm({ ...form, confidentiality: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["internal", "restricted", "confidential"].map((c) => (
                      <SelectItem key={c} value={c} className="capitalize">
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Project</Label>
                <Select value={form.project_id} onValueChange={(v) => setForm({ ...form, project_id: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Company-wide" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Version</Label>
                <Input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="bg-brand hover:bg-brand-soft">
                {saving ? "Uploading…" : "Upload"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <FormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit document"
        description="Update the document metadata. The file itself is not replaced."
        fields={[
          { name: "title", label: "Title", required: true, span: 2 },
          { name: "category", label: "Category", type: "select", options: CATEGORIES },
          { name: "confidentiality", label: "Classification", type: "select", options: ["internal", "restricted", "confidential"] },
          { name: "project_id", label: "Project", type: "select", options: projects.map((p) => ({ value: p.id, label: p.name })), placeholder: "Company-wide" },
          { name: "version", label: "Version" },
        ]}
        initialValues={editing || {}}
        onSubmit={update}
        submitting={saving}
        submitLabel="Save changes"
      />
    </>
  );
}
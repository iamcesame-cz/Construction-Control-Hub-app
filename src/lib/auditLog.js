const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { jobRole } from "@/lib/roles";

// Appends an entry to the protected system audit log.
export async function logAction({ user, action, module, entityType, entityId, detail }) {
  try {
    await db.entities.AuditLog.create({
      actor_name: user?.full_name || user?.email || "Unknown user",
      actor_email: user?.email || "",
      job_role: jobRole(user),
      action,
      module,
      entity_type: entityType || "",
      entity_id: entityId || "",
      detail: detail || "",
    });
  } catch {
    // Audit logging must never block the user's action.
  }
}
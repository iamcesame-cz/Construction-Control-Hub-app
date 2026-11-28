const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>true, me: async()=>({ id:"local-dev", email:"admin@constructionhub.local", full_name:"Local Admin", role:"admin" }), hasToken:()=>true, logout:()=>{}, redirectToLogin:()=>{} }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useQuery } from "@tanstack/react-query";

// Loads a page of records; returns an array. Use `query` for server-side filters.
export function useRecords(entity, query = null, options = {}) {
  const sort = options.sort || "-created_date";
  const limit = options.limit || 200;
  const hasQuery = query && Object.keys(query).length > 0;
  return useQuery({
    queryKey: [entity, query || null, sort, limit],
    queryFn: async () => {
      const res = hasQuery
        ? await db.entities[entity].filter(query, { sort, limit })
        : await db.entities[entity].list({ sort, limit });
      return Array.isArray(res) ? res : res?.items || [];
    },
  });
}
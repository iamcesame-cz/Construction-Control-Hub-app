import { supabase } from "@/lib/localDb";

// PostgREST won't accept a blanket DELETE; neq a null uuid matches every row.
const NULL_UUID = "00000000-0000-0000-0000-000000000000";

// Deletes every row in the given snake_case Supabase tables, then refreshes
// all React Query caches so pages show the empty state.
export async function clearTables(tables) {
  const results = await Promise.all(tables.map((t) => supabase.from(t).delete().neq("id", NULL_UUID)));
  const failed = results.filter((r) => r.error);
  if (failed.length) alert(`Clear failed on ${failed.length}/${tables.length} tables: ${failed[0].error.message}`);
}

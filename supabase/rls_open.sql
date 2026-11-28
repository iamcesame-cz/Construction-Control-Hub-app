-- Open local dev access: disable RLS on the 17 app tables so the anon key
-- (used by the app's localDb adapter) can read and write.
-- Run once in the Supabase SQL Editor of THIS project. Dev-only: do NOT use
-- this pattern for a production database.
do $$
declare
  t text;
begin
  foreach t in array array[
    'approval_action','audit_engagement','audit_finding','audit_log','channel',
    'corrective_action','document','equipment','expense','inventory_item','message',
    'project','purchase_order','request','risk_item','supplier','user'
  ]
  loop
    execute 'alter table ' || quote_ident(t) || ' disable row level security';
  end loop;
end
$$;

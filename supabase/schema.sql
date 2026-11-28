-- Construction Control Hub — Supabase schema for local dev (replaces the Base44 cloud backend)
-- Run in Supabase SQL Editor: paste → Run. Safe to re-run (idempotent: create if not exists).
-- The app's localDb adapter maps db.entities.<Name> to these snake_case tables.

-- Every table gets the same base columns: id (uuid), created_date, updated_date.
-- All columns nullable with defaults so partial inserts from the UI never fail.

create extension if not exists "pgcrypto";

create table if not exists approval_action (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  request_id text, actor_name text, actor_email text, action text, note text
);

create table if not exists audit_engagement (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  title text, code text, audit_area text, year numeric, type text,
  risk_rating text, status text, lead_auditor text, start_date text, end_date text,
  objectives text, scope text, checklist_progress numeric
);

create table if not exists audit_finding (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  engagement_id text, engagement_title text, code text, title text, description text,
  severity text, root_cause text, recommendation text, management_response text,
  owner text, due_date text, status text, area text, project_id text
);

create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  actor_name text, actor_email text, job_role text, action text,
  module text, entity_type text, entity_id text, detail text
);

create table if not exists channel (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  name text, description text, type text, project_id text
);

create table if not exists corrective_action (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  finding_id text, finding_title text, action text, owner text, due_date text,
  status text, verification_note text, completed_date text
);

create table if not exists document (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  title text, category text, project_id text, project_name text, file_uri text,
  file_name text, uploaded_by text, confidentiality text, description text, version text
);

create table if not exists equipment (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  name text, asset_code text, type text, status text, project_id text,
  operator text, last_maintenance text, next_maintenance text, daily_rate numeric, notes text
);

create table if not exists expense (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  description text, project_id text, project_name text, category text, vendor text,
  amount numeric, expense_date text, recorded_by text, payment_method text,
  status text, receipt_uri text
);

create table if not exists inventory_item (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  name text, sku text, category text, unit text, quantity numeric, reorder_level numeric,
  unit_cost numeric, location text, project_id text, notes text
);

create table if not exists message (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  channel_id text, channel_name text, author_name text, author_email text,
  body text, attachment_uri text
);

create table if not exists project (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  name text, code text, client text, location text, status text,
  budget numeric, spent numeric, progress numeric, start_date text, target_end_date text,
  manager_name text, manager_email text, description text
);

create table if not exists purchase_order (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  po_number text, supplier_name text, project_id text, project_name text,
  description text, total_amount numeric, order_date text, expected_delivery text,
  status text, requested_by text, notes text
);

create table if not exists request (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  title text, type text, amount numeric, project_id text, project_name text,
  department text, requested_by_name text, requested_by_email text, justification text,
  needed_by text, priority text, status text, attachment_uri text,
  decided_by text, decided_date text, decision_note text
);

create table if not exists risk_item (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  area text, title text, description text, likelihood numeric, impact numeric,
  score numeric, owner text, mitigation text, status text, review_date text
);

create table if not exists supplier (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  name text, contact_person text, phone text, email text, category text,
  address text, status text, rating numeric, notes text
);

create table if not exists "user" (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  -- name/email/full_name/role are added by the app at write time even though the
  -- schema lists only these; extra columns tolerated.
  full_name text, email text, role text,
  job_role text, phone text, department text, employment_status text,
  assigned_projects jsonb not null default '[]'::jsonb
);

-- Demo data so the dashboard is not empty. Philippine construction setting.
-- Reset first so the script is safe to re-run (duplicate demo rows would break
-- the subqueries below). WARNING: truncates ALL rows in these tables.
truncate "user", approval_action, audit_engagement, audit_finding, audit_log, channel, corrective_action, document, equipment, expense, inventory_item, message, project, purchase_order, request, risk_item, supplier;

insert into project (name, code, client, location, status, budget, spent, progress, start_date, target_end_date, manager_name, manager_email, description) values
('Central Residential Complex', 'PRJ-001', 'StroyInvest Realty', 'Quezon City', 'active', 125000000, 67350000, 54, '2024-03-15', '2025-11-30', 'Ivanov A.S.', 'ivanov@ccp.ph', '120-unit, 16-story apartment building.'),
('Galactica Shopping Center', 'PRJ-002', 'Kozlov Retail Group', 'Makati City', 'active', 89000000, 71200000, 80, '2024-06-01', '2025-08-15', 'Petrova E.V.', 'petrova@ccp.ph', '3-floor mall with underground parking.'),
('Olymp Sports Complex', 'PRJ-003', 'Cebu Municipality', 'Cebu City', 'on_hold', 45000000, 28500000, 63, '2024-09-10', '2025-06-30', 'Sidorov K.L.', 'sidorov@ccp.ph', 'Sports complex with swimming pool.'),
('Sosny Cottage Village', 'PRJ-004', 'DomStroy JSC', 'Antipolo', 'active', 32000000, 9600000, 30, '2025-04-01', '2026-09-30', 'Ivanov A.S.', 'ivanov@ccp.ph', '42 cottages, infrastructure, landscaping.'),
('School No.17 Renovation', 'PRJ-005', 'DepEd', 'Pasig', 'completed', 8500000, 8200000, 100, '2024-07-01', '2025-02-28', 'Petrova E.V.', 'petrova@ccp.ph', 'Major renovation of Building B.')
on conflict do nothing;

insert into request (title, type, amount, project_id, project_name, department, requested_by_name, requested_by_email, justification, needed_by, priority, status) values
('Purchase cement M500 (200 tons)', 'procurement', 960000, (select id from project where code='PRJ-' limit 1), 'Central Residential Complex', 'Procurement', 'Ivanov A.S.', 'ivanov@ccp.ph', 'Cement for 5th floor slab pour', '2025-12-05', 'high', 'pending'),
('Rent tower crane - December', 'service', 680000, (select id from project where code='PRJ-' limit 1), 'Sosny Cottage Village', 'Operations', 'Sidorov K.L.', 'sidorov@ccp.ph', 'Foundation work phase 2', '2025-12-01', 'urgent', 'approved'),
('Hire 10 additional workers', 'hr', 350000, (select id from project where code='PRJ-' limit 1), 'Galactica Shopping Center', 'HR', 'Petrova E.V.', 'petrova@ccp.ph', 'Facade work acceleration', '2025-11-30', 'medium', 'pending')
on conflict do nothing;

insert into audit_finding (engagement_id, engagement_title, code, title, description, severity, root_cause, recommendation, owner, due_date, status, area) values
(null, 'FY2025 Procurement Audit', 'AF-001', 'Missing PO approvals', '3 purchase orders above ₱500k were processed without documented approval.', 'high', 'Weak control over approval workflow', 'Enforce approval gate in the procurement module', 'J. Cruz', '2025-12-15', 'open', 'Procurement'),
(null, 'FY2025 Procurement Audit', 'AF-002', 'Vendor onboarding gaps', '2 vendors lacked complete accreditation documents.', 'medium', 'Checklist not enforced', 'Digitize vendor accreditation checklist', 'M. Reyes', '2026-01-10', 'in_progress', 'Procurement')
on conflict do nothing;

insert into corrective_action (finding_id, finding_title, action, owner, due_date, status) values
('AF-001', 'Missing PO approvals', 'Add approval workflow to PO module', 'J. Cruz', '2025-12-15', 'in_progress'),
('AF-002', 'Vendor onboarding gaps', 'Build digital accreditation form', 'M. Reyes', '2026-01-10', 'open')
on conflict do nothing;

insert into risk_item (area, title, description, likelihood, impact, score, owner, mitigation, status, review_date) values
('Safety', 'Scaffolding compliance', 'Some scaffolds lack inspection tags', 3, 5, 15, 'Safety Officer', 'Weekly inspection rounds', 'open', '2025-12-20'),
('Finance', 'Budget overrun on PRJ-002', 'Galactica at 80% spent on 63% progress', 4, 4, 16, 'Finance Head', 'Weekly spend review', 'open', '2025-12-10'),
('Schedule', 'Materials delay', 'Cement supply chain risk', 2, 4, 8, 'Procurement Head', 'Dual sourcing', 'mitigated', '2026-01-05')
on conflict do nothing;

insert into supplier (name, contact_person, phone, email, category, address, status, rating) values
('Cement-South LLC', 'A. Bautista', '+63 917 123 4567', 'sales@cementsouth.ph', 'cement', 'Laguna', 'active', 4.5),
('MMK Steel', 'R. Domingo', '+63 917 234 5678', 'orders@mmk.ph', 'steel', 'Taguig', 'active', 4.8),
('KCZ Bricks', 'L. Santos', '+63 917 345 6789', 'kcz@bricks.ph', 'masonry', 'Bulacan', 'active', 4.2)
on conflict do nothing;

insert into inventory_item (name, sku, category, unit, quantity, reorder_level, unit_cost, location) values
('Cement M500', 'CEM-500', 'cement', 'tons', 45, 30, 4800, 'Warehouse #1'),
('Rebar A500C d12', 'RB-12', 'steel', 'tons', 18, 10, 52000, 'Warehouse #1'),
('Facing Brick', 'BRK-01', 'masonry', 'pcs', 25000, 15000, 18, 'Warehouse #2'),
('Ready-Mix Concrete B25', 'RMC-25', 'mix', 'm³', 0, 20, 4200, '—')
on conflict do nothing;

insert into equipment (name, asset_code, type, status, operator, daily_rate) values
('Tower Crane TC-5613', 'EQ-001', 'crane', 'in_use', 'TransStroy LLC', 12000),
('Concrete Pump 32m', 'EQ-002', 'pump', 'in_use', 'Shchedry Mix LLC', 9500),
('Backhoe Loader', 'EQ-003', 'excavator', 'idle', '—', 4500)
on conflict do nothing;

insert into channel (name, description, type) values
('general', 'Company-wide announcements', 'public'),
('project-prj-001', 'Central Residential Complex', 'project'),
('procurement', 'Procurement coordination', 'public')
on conflict do nothing;

insert into message (channel_id, channel_name, author_name, author_email, body) values
('general', 'General', 'System', 'system@ccp.ph', 'Welcome to the Construction Control Hub local workspace.')
on conflict do nothing;

insert into audit_engagement (title, code, audit_area, year, type, risk_rating, status, lead_auditor, start_date, end_date, objectives, scope, checklist_progress) values
('FY2025 Procurement Audit', 'AE-2025-01', 'Procurement', 2025, 'internal', 'high', 'in_progress', 'Local Admin', '2025-11-01', '2025-12-15', 'Review PO compliance and vendor onboarding', 'All POs above ₱100k in FY2025', 60)
on conflict do nothing;

insert into purchase_order (po_number, supplier_name, project_id, project_name, description, total_amount, order_date, expected_delivery, status, requested_by) values
('PO-2025-014', 'Cement-South LLC', (select id from project where code='PRJ-' limit 1), 'Central Residential Complex', 'Cement M500, 200 tons', 960000, '2025-11-20', '2025-11-28', 'approved', 'Ivanov A.S.'),
('PO-2025-015', 'MMK Steel', (select id from project where code='PRJ-' limit 1), 'Galactica Shopping Center', 'Rebar A500C, 40 tons', 2080000, '2025-11-22', '2025-12-02', 'pending', 'Petrova E.V.')
on conflict do nothing;

insert into expense (description, project_id, project_name, category, vendor, amount, expense_date, recorded_by, payment_method, status) values
('Cement M500 - 500 tons', (select id from project where code='PRJ-' limit 1), 'Central Residential Complex', 'Materials', 'Cement-South LLC', 2400000, '2025-11-24', 'Ivanov A.S.', 'bank_transfer', 'approved'),
('November payroll', (select id from project where code='PRJ-' limit 1), 'Galactica Shopping Center', 'Labor', '—', 1850000, '2025-11-23', 'Petrova E.V.', 'bank_transfer', 'approved'),
('Tower crane rental - November', (select id from project where code='PRJ-' limit 1), 'Sosny Cottage Village', 'Equipment', 'TransStroy LLC', 680000, '2025-11-22', 'Sidorov K.L.', 'bank_transfer', 'pending')
on conflict do nothing;

insert into document (title, category, project_id, project_name, file_name, uploaded_by, confidentiality, version) values
('Contract PRJ-001', 'contract', (select id from project where code='PRJ-' limit 1), 'Central Residential Complex', 'contract-prj001.pdf', 'Local Admin', 'internal', 'v1'),
('Method Statement - 5th floor slab', 'safety', (select id from project where code='PRJ-' limit 1), 'Central Residential Complex', 'ms-slab5.pdf', 'Ivanov A.S.', 'internal', 'v2')
on conflict do nothing;

insert into approval_action (request_id, actor_name, actor_email, action, note) values
('req-002', 'Local Admin', 'admin@constructionhub.local', 'approved', 'Crane needed for foundation phase 2')
on conflict do nothing;

insert into "user" (full_name, email, role, job_role, department, employment_status) values
('Ivanov A.S.', 'ivanov@ccp.ph', 'manager', 'Project Manager', 'Operations', 'active'),
('Petrova E.V.', 'petrova@ccp.ph', 'manager', 'Project Manager', 'Operations', 'active'),
('J. Cruz', 'jcruz@ccp.ph', 'staff', 'Internal Auditor', 'Audit', 'active'),
('M. Reyes', 'mreyes@ccp.ph', 'staff', 'Auditor', 'Audit', 'active')
on conflict do nothing;

insert into audit_log (actor_name, actor_email, job_role, action, module, entity_type, entity_id, detail) values
('System', 'system@ccp.ph', 'System Administrator', 'seed', 'system', 'database', 'local', 'Local dev seed data loaded')
on conflict do nothing;

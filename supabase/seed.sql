-- Optional demo data — fictional only (safe to publish).
-- Apply after `schema.sql` on a fresh database:
--   psql "$DATABASE_URL" -f supabase/seed.sql
--
-- Login:  demo@example.com
-- Password: Demo1234

BEGIN;

INSERT INTO public.users (id, email, password_hash, name, phone, email_verified)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'demo@example.com',
  '$2b$10$8thLBxmn6CGfTSATcwNLV.3dDULLHq72wdr9FULFyv9JctgbBugy6',
  'Demo User',
  '+10000000000',
  true
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.profiles (id, name, phone)
VALUES ('00000000-0000-4000-8000-000000000001', 'Demo User', '+10000000000')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.messes (id, name, mess_code, created_by)
VALUES (
  '00000000-0000-4000-8000-000000000002',
  'Demo Mess',
  'DEMO1234',
  '00000000-0000-4000-8000-000000000001'
)
ON CONFLICT (mess_code) DO NOTHING;

INSERT INTO public.memberships (user_id, mess_id, role, status)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  'manager',
  'active'
)
ON CONFLICT (user_id, mess_id) DO NOTHING;

INSERT INTO public.menus (mess_id, date, breakfast, lunch, dinner)
VALUES (
  '00000000-0000-4000-8000-000000000002',
  CURRENT_DATE,
  'Paratha & Egg',
  'Rice, Dal, Chicken',
  'Rice, Fish Curry'
)
ON CONFLICT (mess_id, date) DO NOTHING;

COMMIT;
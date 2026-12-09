-- =====================================================================
-- TrustPath database schema
-- Run this whole file once in the Supabase SQL editor (Project -> SQL editor).
-- It is safe to run again: tables use "if not exists" and seed rows use
-- "on conflict" / "where not exists".
--
-- Row Level Security is intentionally NOT enabled (hackathon shortcut).
-- All access goes through Next.js server routes that use the service-role key.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables

create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  role          text not null check (role in ('student', 'consultant')),
  full_name     text not null,
  email         text not null,
  is_demo       boolean not null default false,
  onboarded     boolean not null default false,
  status        text not null default 'pending' check (status in ('pending', 'verified', 'flagged')),
  trust_score   integer check (trust_score between 0 and 100),
  risk          text check (risk in ('low', 'medium', 'high')),
  reasons       jsonb not null default '[]'::jsonb,   -- [{ "state": "pass|warn|fail", "text": "..." }]
  used_fallback boolean not null default false,
  created_at    timestamptz not null default now()
);

create table if not exists public.consultant_profiles (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  business_name  text not null,
  license_number text not null,
  office_address text not null,
  website        text not null
);

create table if not exists public.student_profiles (
  user_id                uuid primary key references public.profiles(id) on delete cascade,
  country                text not null,
  target_countries       text[] not null default '{}',
  gpa                    numeric(3,2) not null,
  share_gpa              boolean not null default false,
  share_target_countries boolean not null default false,
  share_contact          boolean not null default false,  -- stays locked until a handshake exists
  contact_email          text,
  contact_phone          text
);

create table if not exists public.documents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  kind         text not null check (kind in ('license', 'transcript')),
  storage_path text not null,
  mime         text not null,
  file_hash    text,
  extracted    jsonb,        -- strict JSON read from the document (or pre-stored for demo accounts)
  created_at   timestamptz not null default now()
);
create index if not exists documents_user_idx on public.documents(user_id);
create index if not exists documents_hash_idx on public.documents(file_hash);

create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body         text not null,
  created_at   timestamptz not null default now()
);
create index if not exists messages_pair_idx on public.messages(sender_id, recipient_id, created_at);

create table if not exists public.flags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,  -- who the flag is about
  message_id uuid references public.messages(id) on delete cascade,           -- null for verification flags
  risk       text not null check (risk in ('low', 'medium', 'high')),
  reason     text not null,
  kind       text not null,
  source     text not null check (source in ('rule', 'ai', 'verification')),
  resolved   boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists flags_user_idx on public.flags(user_id);
create index if not exists flags_message_idx on public.flags(message_id);

create table if not exists public.handshakes (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  student_id    uuid not null references public.profiles(id) on delete cascade,
  consultant_id uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique (student_id, consultant_id)
);

create table if not exists public.mock_registry (
  license_number text primary key,
  business_name  text not null,
  holder_name    text,
  status         text not null default 'active',
  expires_on     date not null,
  issuing_body   text
);

-- ---------------------------------------------------------------- storage
-- Private bucket "documents". "public = false" means files can never be read
-- through a public URL. The app reads and writes files only on the server.
-- (You can also create it by hand: Storage -> New bucket -> name "documents",
--  leave "Public bucket" switched OFF.)
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do update set public = false;

-- BEGIN GENERATED SEED (run `npm run gen:sql` to regenerate)
-- Mock registry (sample license data used by the verification checks)
insert into public.mock_registry (license_number, business_name, holder_name, status, expires_on, issuing_body) values
  ('LIC-48213', 'Northbridge Education Consulting Ltd', 'Amara Okafor', 'active', '2028-06-30', 'National Education Consultants Board'),
  ('LIC-77120', 'Harbor Study Abroad Services', 'Samuel Ito', 'active', '2027-11-15', 'National Education Consultants Board'),
  ('LIC-30954', 'Globe Path Advisory', 'Leila Haddad', 'active', '2029-02-01', 'National Education Consultants Board'),
  ('LIC-19002', 'Summit Scholar Partners', 'Peter Kowalski', 'expired', '2023-03-31', 'National Education Consultants Board')
on conflict (license_number) do update set business_name = excluded.business_name, holder_name = excluded.holder_name,
  status = excluded.status, expires_on = excluded.expires_on, issuing_body = excluded.issuing_body;

-- Demo auth users. Password for all four: TrustPath-demo-2026!
do $$
declare r record;
begin
  for r in select * from (values
    ('00000000-0000-4000-8000-000000000001'::uuid, 'genuine.consultant@demo.example.com'),
    ('00000000-0000-4000-8000-000000000002'::uuid, 'fake.consultant@demo.example.com'),
    ('00000000-0000-4000-8000-000000000003'::uuid, 'genuine.student@demo.example.com'),
    ('00000000-0000-4000-8000-000000000004'::uuid, 'suspicious.student@demo.example.com')
  ) as t(id, email) loop
    if not exists (select 1 from auth.users where email = r.email) then
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change, email_change_token_new)
      values ('00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated', r.email,
        crypt('TrustPath-demo-2026!', gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), r.id, r.id::text,
        jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true), 'email', now(), now(), now());
    end if;
  end loop;
end $$;

-- Demo profiles with their verification results (ids are looked up by email)
insert into public.profiles (id, role, full_name, email, is_demo, onboarded, status, trust_score, risk, reasons, used_fallback)
select u.id, d.role, d.full_name, d.email, true, true, d.status, d.score, d.risk, d.reasons, false from (values
  ('genuine.consultant@demo.example.com', 'consultant', 'Amara Okafor', 'verified', 100, 'low', '[{"state":"pass","text":"We found this license number in the registry."},{"state":"pass","text":"The business name matches the registry."},{"state":"pass","text":"The license is current and valid until June 30, 2028."},{"state":"pass","text":"The details you typed match your document."},{"state":"pass","text":"We found no signs that the document was edited."}]'::jsonb),
  ('fake.consultant@demo.example.com', 'consultant', 'Victor Lane', 'flagged', 15, 'high', '[{"state":"fail","text":"We couldn''t find this license number in the registry."},{"state":"fail","text":"We couldn''t compare the business name because the license wasn''t found."},{"state":"fail","text":"We couldn''t confirm the license dates."},{"state":"pass","text":"The details you typed match your document."},{"state":"fail","text":"The document shows signs of editing: font mismatch around the license number."}]'::jsonb),
  ('genuine.student@demo.example.com', 'student', 'Daniel Mensah', 'verified', 100, 'low', '[{"state":"pass","text":"The name on the transcript matches your profile."},{"state":"pass","text":"The GPA on the transcript matches the GPA you entered."},{"state":"pass","text":"We found no signs that the document was edited."},{"state":"pass","text":"We found no duplicate accounts."}]'::jsonb),
  ('suspicious.student@demo.example.com', 'student', 'Tariq Hossain', 'flagged', 45, 'high', '[{"state":"pass","text":"The name on the transcript matches your profile."},{"state":"fail","text":"The GPA on the transcript (2.90) doesn''t match the one you entered (3.90)."},{"state":"fail","text":"The document shows signs of editing: grade values look edited."},{"state":"pass","text":"We found no duplicate accounts."}]'::jsonb)
) as d(email, role, full_name, status, score, risk, reasons)
join auth.users u on u.email = d.email
on conflict (id) do update set status = excluded.status, trust_score = excluded.trust_score, risk = excluded.risk,
  reasons = excluded.reasons, onboarded = true, is_demo = true;

insert into public.consultant_profiles (user_id, business_name, license_number, office_address, website)
select u.id, d.business_name, d.license_number, d.office_address, d.website from (values
  ('genuine.consultant@demo.example.com', 'Northbridge Education Consulting Ltd', 'LIC-48213', '14 Harbour Street, Accra, Ghana', 'https://northbridge-edu.example.com'),
  ('fake.consultant@demo.example.com', 'Bright Future Overseas Consulting', 'LIC-99999', '7 Market Road, Lagos, Nigeria', 'https://brightfuture-overseas.example.com')
) as d(email, business_name, license_number, office_address, website)
join auth.users u on u.email = d.email
on conflict (user_id) do update set business_name = excluded.business_name, license_number = excluded.license_number,
  office_address = excluded.office_address, website = excluded.website;

insert into public.student_profiles (user_id, country, target_countries, gpa, share_gpa, share_target_countries, share_contact, contact_email, contact_phone)
select u.id, d.country, d.targets, d.gpa, d.share_gpa, d.share_targets, false, d.email, d.phone from (values
  ('genuine.student@demo.example.com', 'Ghana', array['Germany', 'Canada']::text[], 3.7::numeric, true, true, '+233 24 555 0142'),
  ('suspicious.student@demo.example.com', 'Bangladesh', array['United Kingdom']::text[], 3.9::numeric, true, false, '+880 1711 555 019')
) as d(email, country, targets, gpa, share_gpa, share_targets, phone)
join auth.users u on u.email = d.email
on conflict (user_id) do update set country = excluded.country, target_countries = excluded.target_countries, gpa = excluded.gpa,
  share_gpa = excluded.share_gpa, share_target_countries = excluded.share_target_countries;

-- Pre-stored document readings so the demo works with no AI key.
-- (The sample document files themselves are uploaded by `npm run seed`.)
insert into public.documents (user_id, kind, storage_path, mime, extracted)
select u.id, d.kind, u.id::text || '/' || d.kind || '/sample.svg', 'image/svg+xml', d.extracted from (values
  ('genuine.consultant@demo.example.com', 'license', '{"business_name":"Northbridge Education Consulting Ltd","license_number":"LIC-48213","holder_name":"Amara Okafor","expiry_date":"2028-06-30","issuing_body":"National Education Consultants Board","tamper_signals":[]}'::jsonb),
  ('fake.consultant@demo.example.com', 'license', '{"business_name":"Bright Future Overseas Consulting","license_number":"LIC-99999","holder_name":"Victor Lane","expiry_date":"2027-12-31","issuing_body":"National Education Consultants Board","tamper_signals":["Font mismatch around the license number","Edited date field"]}'::jsonb),
  ('genuine.student@demo.example.com', 'transcript', '{"student_name":"Daniel Mensah","gpa":3.7,"institution":"University of Ghana","tamper_signals":[]}'::jsonb),
  ('suspicious.student@demo.example.com', 'transcript', '{"student_name":"Tariq Hossain","gpa":2.9,"institution":"Dhaka City College","tamper_signals":["Grade values look edited"]}'::jsonb)
) as d(email, kind, extracted)
join auth.users u on u.email = d.email
where not exists (select 1 from public.documents x where x.user_id = u.id and x.kind = d.kind);

-- Verification flags
insert into public.flags (user_id, risk, reason, kind, source)
select u.id, d.risk, d.reason, d.kind, 'verification' from (values
  ('fake.consultant@demo.example.com', 'high', 'We couldn''t find this license number in the registry.', 'license_not_found'),
  ('fake.consultant@demo.example.com', 'high', 'The document shows signs of editing: font mismatch around the license number.', 'tamper'),
  ('suspicious.student@demo.example.com', 'high', 'The GPA on the transcript (2.90) doesn''t match the one you entered (3.90).', 'gpa_mismatch'),
  ('suspicious.student@demo.example.com', 'high', 'The document shows signs of editing: grade values look edited.', 'tamper')
) as d(email, risk, reason, kind)
join auth.users u on u.email = d.email
where not exists (select 1 from public.flags x where x.user_id = u.id and x.kind = d.kind and x.source = 'verification');

-- Demo conversations, with the flags the rule engine raises on them
insert into public.messages (id, sender_id, recipient_id, body, created_at)
select m.id, s.id, r.id, m.body, now() - make_interval(mins => m.mins) from (values
  ('00000000-0000-4000-9000-000000000001'::uuid, 'genuine.student@demo.example.com', 'genuine.consultant@demo.example.com', 'Hello Ms. Okafor, I''m applying for scholarships in Germany and Canada. Could we talk about my timeline?', 95),
  ('00000000-0000-4000-9000-000000000002'::uuid, 'genuine.consultant@demo.example.com', 'genuine.student@demo.example.com', 'Hi Daniel, happy to help. Let''s start with your deadlines and the documents you already have.', 88),
  ('00000000-0000-4000-9000-000000000003'::uuid, 'fake.consultant@demo.example.com', 'genuine.student@demo.example.com', 'Hello Daniel! We guarantee your visa, 100% guaranteed. Pay now to secure your slot, the offer ends tonight.', 60),
  ('00000000-0000-4000-9000-000000000004'::uuid, 'genuine.student@demo.example.com', 'fake.consultant@demo.example.com', 'That sounds too good to be true. Can you show me your registry listing first?', 52),
  ('00000000-0000-4000-9000-000000000005'::uuid, 'suspicious.student@demo.example.com', 'genuine.consultant@demo.example.com', 'Hi, I need a fast approval. Can you share your login details so I can check my file?', 30)
) as m(id, sender, recipient, body, mins)
join auth.users s on s.email = m.sender
join auth.users r on r.email = m.recipient
on conflict (id) do nothing;

insert into public.flags (user_id, message_id, risk, reason, kind, source)
select s.id, f.message_id, f.risk, f.reason, f.kind, 'rule' from (values
  ('00000000-0000-4000-9000-000000000003'::uuid, 'fake.consultant@demo.example.com', 'high', 'Promising a guaranteed visa, scholarship or admission isn''t something anyone can honestly do.', 'guarantee_claim'),
  ('00000000-0000-4000-9000-000000000003'::uuid, 'fake.consultant@demo.example.com', 'high', 'Pushing you to pay right away is a common pressure tactic. Take your time and check first.', 'payment_pressure'),
  ('00000000-0000-4000-9000-000000000003'::uuid, 'fake.consultant@demo.example.com', 'medium', 'This message creates a rush. Real opportunities rarely disappear within hours.', 'artificial_urgency'),
  ('00000000-0000-4000-9000-000000000005'::uuid, 'suspicious.student@demo.example.com', 'high', 'Nobody on TrustPath should ask for your password, PIN or one-time code.', 'credential_request')
) as f(message_id, email, risk, reason, kind)
join auth.users s on s.email = f.email
where not exists (select 1 from public.flags x where x.message_id = f.message_id and x.kind = f.kind);
-- END GENERATED SEED

/**
 * Regenerates the seed block inside supabase/schema.sql from lib/core/demo-data.ts,
 * using the same scoring and flag code the app uses, so SQL and app can never drift.
 * Usage: npm run gen:sql
 */
import fs from "node:fs";
import path from "node:path";
import { DEMO_ACCOUNTS, DEMO_MESSAGES, DEMO_PASSWORD, DEMO_REGISTRY } from "../lib/core/demo-data";
import { consultantChecks, studentChecks, summarize } from "../lib/core/scoring";
import { scanMessage } from "../lib/core/flagRules";

const q = (s: string | null | undefined) => (s == null ? "null" : `'${s.replace(/'/g, "''")}'`);
const j = (o: unknown) => `${q(JSON.stringify(o))}::jsonb`;

const today = new Date("2026-12-09T00:00:00Z");
const out: string[] = [];

out.push("-- Mock registry (sample license data used by the verification checks)");
out.push("insert into public.mock_registry (license_number, business_name, holder_name, status, expires_on, issuing_body) values");
out.push(
  DEMO_REGISTRY.map((r) => `  (${q(r.license_number)}, ${q(r.business_name)}, ${q(r.holder_name)}, ${q(r.status)}, ${q(r.expires_on)}, ${q(r.issuing_body)})`).join(",\n") +
    "\non conflict (license_number) do update set business_name = excluded.business_name, holder_name = excluded.holder_name,\n  status = excluded.status, expires_on = excluded.expires_on, issuing_body = excluded.issuing_body;",
);
out.push("");
out.push("-- Demo auth users. Password for all four: " + DEMO_PASSWORD);
out.push("do $$");
out.push("declare r record;");
out.push("begin");
out.push("  for r in select * from (values");
out.push(DEMO_ACCOUNTS.map((a) => `    (${q(a.id)}::uuid, ${q(a.email)})`).join(",\n"));
out.push("  ) as t(id, email) loop");
out.push("    if not exists (select 1 from auth.users where email = r.email) then");
out.push("      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,");
out.push("        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,");
out.push("        confirmation_token, recovery_token, email_change, email_change_token_new)");
out.push(`      values ('00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated', r.email,`);
out.push(`        crypt(${q(DEMO_PASSWORD)}, gen_salt('bf')), now(),`);
out.push(`        '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');`);
out.push("      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)");
out.push("      values (gen_random_uuid(), r.id, r.id::text,");
out.push(`        jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true), 'email', now(), now(), now());`);
out.push("    end if;");
out.push("  end loop;");
out.push("end $$;");
out.push("");

const results = DEMO_ACCOUNTS.map((a) => {
  if (a.role === "consultant") {
    const c = a.consultant!;
    const reg = DEMO_REGISTRY.find((r) => r.license_number.toLowerCase() === c.licenseNumber.toLowerCase()) ?? null;
    return summarize(consultantChecks({ form: { businessName: c.businessName, licenseNumber: c.licenseNumber }, extraction: a.licenseExtraction!, registry: reg, today }));
  }
  const s = a.student!;
  return summarize(studentChecks({ form: { fullName: a.fullName, gpa: s.gpa }, extraction: a.transcriptExtraction!, hasDuplicate: false }));
});

out.push("-- Demo profiles with their verification results (ids are looked up by email)");
out.push("insert into public.profiles (id, role, full_name, email, is_demo, onboarded, status, trust_score, risk, reasons, used_fallback)");
out.push("select u.id, d.role, d.full_name, d.email, true, true, d.status, d.score, d.risk, d.reasons, false from (values");
out.push(
  DEMO_ACCOUNTS.map((a, i) => {
    const r = results[i];
    return `  (${q(a.email)}, ${q(a.role)}, ${q(a.fullName)}, ${q(r.status)}, ${r.score}, ${q(r.risk)}, ${j(r.reasons)})`;
  }).join(",\n"),
);
out.push(") as d(email, role, full_name, status, score, risk, reasons)");
out.push("join auth.users u on u.email = d.email");
out.push("on conflict (id) do update set status = excluded.status, trust_score = excluded.trust_score, risk = excluded.risk,");
out.push("  reasons = excluded.reasons, onboarded = true, is_demo = true;");
out.push("");

out.push("insert into public.consultant_profiles (user_id, business_name, license_number, office_address, website)");
out.push("select u.id, d.business_name, d.license_number, d.office_address, d.website from (values");
out.push(
  DEMO_ACCOUNTS.filter((a) => a.consultant)
    .map((a) => `  (${q(a.email)}, ${q(a.consultant!.businessName)}, ${q(a.consultant!.licenseNumber)}, ${q(a.consultant!.officeAddress)}, ${q(a.consultant!.website)})`)
    .join(",\n"),
);
out.push(") as d(email, business_name, license_number, office_address, website)");
out.push("join auth.users u on u.email = d.email");
out.push("on conflict (user_id) do update set business_name = excluded.business_name, license_number = excluded.license_number,");
out.push("  office_address = excluded.office_address, website = excluded.website;");
out.push("");

out.push("insert into public.student_profiles (user_id, country, target_countries, gpa, share_gpa, share_target_countries, share_contact, contact_email, contact_phone)");
out.push("select u.id, d.country, d.targets, d.gpa, d.share_gpa, d.share_targets, false, d.email, d.phone from (values");
out.push(
  DEMO_ACCOUNTS.filter((a) => a.student)
    .map((a) => {
      const s = a.student!;
      return `  (${q(a.email)}, ${q(s.country)}, array[${s.targetCountries.map(q).join(", ")}]::text[], ${s.gpa}::numeric, ${s.shareGpa}, ${s.shareTargetCountries}, ${q(s.contactPhone)})`;
    })
    .join(",\n"),
);
out.push(") as d(email, country, targets, gpa, share_gpa, share_targets, phone)");
out.push("join auth.users u on u.email = d.email");
out.push("on conflict (user_id) do update set country = excluded.country, target_countries = excluded.target_countries, gpa = excluded.gpa,");
out.push("  share_gpa = excluded.share_gpa, share_target_countries = excluded.share_target_countries;");
out.push("");

out.push("-- Pre-stored document readings so the demo works with no AI key.");
out.push("-- (The sample document files themselves are uploaded by `npm run seed`.)");
out.push("insert into public.documents (user_id, kind, storage_path, mime, extracted)");
out.push("select u.id, d.kind, u.id::text || '/' || d.kind || '/sample.svg', 'image/svg+xml', d.extracted from (values");
out.push(
  DEMO_ACCOUNTS.map((a) => `  (${q(a.email)}, ${q(a.role === "consultant" ? "license" : "transcript")}, ${j(a.role === "consultant" ? a.licenseExtraction : a.transcriptExtraction)})`).join(",\n"),
);
out.push(") as d(email, kind, extracted)");
out.push("join auth.users u on u.email = d.email");
out.push("where not exists (select 1 from public.documents x where x.user_id = u.id and x.kind = d.kind);");
out.push("");

out.push("-- Verification flags");
out.push("insert into public.flags (user_id, risk, reason, kind, source)");
out.push("select u.id, d.risk, d.reason, d.kind, 'verification' from (values");
const vflags: string[] = [];
DEMO_ACCOUNTS.forEach((a, i) => results[i].flags.forEach((f) => vflags.push(`  (${q(a.email)}, ${q(f.risk)}, ${q(f.reason)}, ${q(f.kind)})`)));
out.push(vflags.join(",\n"));
out.push(") as d(email, risk, reason, kind)");
out.push("join auth.users u on u.email = d.email");
out.push("where not exists (select 1 from public.flags x where x.user_id = u.id and x.kind = d.kind and x.source = 'verification');");
out.push("");

out.push("-- Demo conversations, with the flags the rule engine raises on them");
out.push("insert into public.messages (id, sender_id, recipient_id, body, created_at)");
out.push("select m.id, s.id, r.id, m.body, now() - make_interval(mins => m.mins) from (values");
const mids = DEMO_MESSAGES.map((_, i) => `00000000-0000-4000-9000-00000000000${i + 1}`);
out.push(DEMO_MESSAGES.map((m, i) => `  (${q(mids[i])}::uuid, ${q(DEMO_ACCOUNTS.find((a) => a.key === m.from)!.email)}, ${q(DEMO_ACCOUNTS.find((a) => a.key === m.to)!.email)}, ${q(m.body)}, ${m.minutesAgo})`).join(",\n"));
out.push(") as m(id, sender, recipient, body, mins)");
out.push("join auth.users s on s.email = m.sender");
out.push("join auth.users r on r.email = m.recipient");
out.push("on conflict (id) do nothing;");
out.push("");
out.push("insert into public.flags (user_id, message_id, risk, reason, kind, source)");
out.push("select s.id, f.message_id, f.risk, f.reason, f.kind, 'rule' from (values");
const mflags: string[] = [];
DEMO_MESSAGES.forEach((m, i) => scanMessage(m.body).forEach((f) => mflags.push(`  (${q(mids[i])}::uuid, ${q(DEMO_ACCOUNTS.find((a) => a.key === m.from)!.email)}, ${q(f.risk)}, ${q(f.reason)}, ${q(f.kind)})`)));
out.push(mflags.join(",\n"));
out.push(") as f(message_id, email, risk, reason, kind)");
out.push("join auth.users s on s.email = f.email");
out.push("where not exists (select 1 from public.flags x where x.message_id = f.message_id and x.kind = f.kind);");

const file = path.join(__dirname, "..", "supabase", "schema.sql");
const src = fs.readFileSync(file, "utf8");
const begin = "-- BEGIN GENERATED SEED (run `npm run gen:sql` to regenerate)";
const end = "-- END GENERATED SEED";
const a = src.indexOf(begin);
const b = src.indexOf(end);
if (a < 0 || b < 0) throw new Error("Seed markers not found in schema.sql");
fs.writeFileSync(file, src.slice(0, a) + begin + "\n" + out.join("\n") + "\n" + src.slice(b));
console.log("schema.sql seed block regenerated.");
results.forEach((r, i) => console.log(DEMO_ACCOUNTS[i].key, r.score, r.risk, r.status));

import { admin, must } from "@/lib/server/db";
import { DEMO_ACCOUNTS, DEMO_MESSAGES, DEMO_PASSWORD, DEMO_REGISTRY, type DemoAccount } from "@/lib/core/demo-data";
import { scanMessage } from "@/lib/core/flagRules";
import { BUCKET, removeDocuments, sha256 } from "@/lib/server/storage";
import { verifyConsultant, verifyStudent } from "@/lib/server/verification";
import type { DocumentRow } from "@/lib/server/rows";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

/** A simple generated sample document so the demo files look real. */
function sampleSvg(a: DemoAccount): string {
  const isLicense = a.role === "consultant";
  const title = isLicense ? "BUSINESS LICENSE" : "OFFICIAL TRANSCRIPT";
  const lines = isLicense
    ? [a.licenseExtraction!.business_name, `License No. ${a.licenseExtraction!.license_number}`, `Holder: ${a.licenseExtraction!.holder_name}`, `Valid until ${a.licenseExtraction!.expiry_date}`]
    : [a.transcriptExtraction!.student_name, a.transcriptExtraction!.institution ?? "", `Cumulative GPA: ${a.transcriptExtraction!.gpa.toFixed(2)} / 4.00`, "Bachelor of Science"];
  const body = lines.map((l, i) => `<text x="60" y="${190 + i * 44}" font-size="24" fill="#1f2937" font-family="Georgia, serif">${esc(l)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560"><rect width="800" height="560" fill="#fffdf7"/><rect x="20" y="20" width="760" height="520" fill="none" stroke="#0B1F4B" stroke-width="3"/><text x="400" y="110" text-anchor="middle" font-size="34" font-weight="bold" fill="#0B1F4B" font-family="Georgia, serif">${title}</text><line x1="60" y1="135" x2="740" y2="135" stroke="#0B1F4B"/>${body}<text x="60" y="500" font-size="14" fill="#6b7280" font-family="sans-serif">Sample document for the TrustPath demo</text></svg>`;
}

async function findUserId(email: string): Promise<string | null> {
  let page = 1;
  for (;;) {
    const { data, error } = await admin().auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error("Could not list users");
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
    page++;
  }
}

async function ensureAuthUser(a: DemoAccount): Promise<string> {
  const existing = await findUserId(a.email);
  if (existing) {
    await admin().auth.admin.updateUserById(existing, { password: DEMO_PASSWORD, email_confirm: true });
    return existing;
  }
  const { data, error } = await admin().auth.admin.createUser({
    email: a.email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: a.fullName, role: a.role },
  });
  if (error || !data.user) throw new Error(`Could not create demo user ${a.email}: ${error?.message}`);
  return data.user.id;
}

/**
 * Creates or resets the four demo accounts, the registry, documents, verification
 * results and a short pre-flagged conversation. Safe to run again at any time.
 */
export async function seedDemo(): Promise<{ accounts: number }> {
  const db = admin();

  must(
    await db.from("mock_registry").upsert(DEMO_REGISTRY, { onConflict: "license_number" }),
    "We couldn't set up the registry data.",
  );

  const ids = new Map<string, string>();
  for (const a of DEMO_ACCOUNTS) ids.set(a.key, await ensureAuthUser(a));
  const idList = [...ids.values()];

  // Wipe everything the demo accounts did, so the pitch always starts clean.
  const docs = must(await db.from("documents").select("*").in("user_id", idList)) as DocumentRow[];
  await removeDocuments(docs.map((d) => d.storage_path));
  must(await db.from("handshakes").delete().or(`student_id.in.(${idList.join(",")}),consultant_id.in.(${idList.join(",")})`));
  must(await db.from("messages").delete().or(`sender_id.in.(${idList.join(",")}),recipient_id.in.(${idList.join(",")})`));
  must(await db.from("flags").delete().in("user_id", idList));
  must(await db.from("documents").delete().in("user_id", idList));

  for (const a of DEMO_ACCOUNTS) {
    const id = ids.get(a.key)!;
    must(
      await db.from("profiles").upsert(
        { id, role: a.role, full_name: a.fullName, email: a.email, is_demo: true, onboarded: false, status: "pending", trust_score: null, risk: null, reasons: [], used_fallback: false },
        { onConflict: "id" },
      ),
    );
    if (a.consultant) {
      must(
        await db.from("consultant_profiles").upsert(
          { user_id: id, business_name: a.consultant.businessName, license_number: a.consultant.licenseNumber, office_address: a.consultant.officeAddress, website: a.consultant.website },
          { onConflict: "user_id" },
        ),
      );
    }
    if (a.student) {
      must(
        await db.from("student_profiles").upsert(
          {
            user_id: id,
            country: a.student.country,
            target_countries: a.student.targetCountries,
            gpa: a.student.gpa,
            share_gpa: a.student.shareGpa,
            share_target_countries: a.student.shareTargetCountries,
            share_contact: false,
            contact_email: a.email,
            contact_phone: a.student.contactPhone,
          },
          { onConflict: "user_id" },
        ),
      );
    }

    // Sample document file plus the pre-stored reading (so no AI key is needed).
    const svg = Buffer.from(sampleSvg(a), "utf8");
    const kind = a.role === "consultant" ? "license" : "transcript";
    const path = `${id}/${kind}/sample.svg`;
    const up = await db.storage.from(BUCKET).upload(path, svg, { contentType: "image/svg+xml", upsert: true });
    if (up.error) console.warn("[seed] sample upload skipped:", up.error.message);
    must(
      await db.from("documents").insert({
        user_id: id,
        kind,
        storage_path: path,
        mime: "image/svg+xml",
        file_hash: sha256(svg),
        extracted: a.role === "consultant" ? a.licenseExtraction : a.transcriptExtraction,
      }),
    );

    // Same pipeline the app uses for everyone else.
    if (a.role === "consultant") await verifyConsultant(id);
    else await verifyStudent(id);
  }

  // Conversations with the flags the rule engine raises.
  const now = Date.now();
  for (const m of DEMO_MESSAGES) {
    const senderId = ids.get(m.from)!;
    const row = must(
      await db
        .from("messages")
        .insert({
          sender_id: senderId,
          recipient_id: ids.get(m.to)!,
          body: m.body,
          created_at: new Date(now - m.minutesAgo * 60000).toISOString(),
        })
        .select("id")
        .single(),
    ) as { id: string };
    const flags = scanMessage(m.body);
    if (flags.length) {
      must(
        await db.from("flags").insert(
          flags.map((f) => ({ user_id: senderId, message_id: row.id, risk: f.risk, reason: f.reason, kind: f.kind, source: "rule" })),
        ),
      );
    }
  }
  return { accounts: DEMO_ACCOUNTS.length };
}

export async function isDemoSeeded(): Promise<boolean> {
  const rows = must(await admin().from("profiles").select("id").eq("is_demo", true).eq("onboarded", true).limit(4)) as { id: string }[];
  return rows.length >= DEMO_ACCOUNTS.length;
}

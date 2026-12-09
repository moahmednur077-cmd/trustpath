import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { FakeBackend } from "./helpers/fake-supabase";

// The API routes talk to Supabase through lib/supabase/admin. Swap it for the PGlite-backed fake.
let backend: FakeBackend;
vi.mock("@/lib/supabase/admin", async () => {
  const { createFakeBackend, ConfigError } = await import("./helpers/fake-supabase");
  backend = await createFakeBackend();
  return { ConfigError, admin: () => backend.admin(), anonServer: () => backend.anonServer() };
});

process.env.DEMO_MODE = "true";
delete process.env.LLM_API_KEY; // no-AI mode: the whole app must still work

type Handler = (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;

async function call(handler: Handler, method: string, url: string, opts: { token?: string; json?: unknown; form?: FormData; params?: Record<string, string> } = {}) {
  const headers: Record<string, string> = {};
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  let body: BodyInit | undefined;
  if (opts.json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(opts.json);
  } else if (opts.form) body = opts.form;
  const res = await handler(new NextRequest(`http://localhost${url}`, { method, headers, body }), { params: Promise.resolve(opts.params ?? {}) });
  return { status: res.status, body: (await res.json()) as Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
}

const tokens: Record<string, string> = {};
const ids: Record<string, string> = {};
let routes: Record<string, Record<string, Handler>>;

beforeAll(async () => {
  routes = {
    demoLogin: (await import("@/app/api/auth/demo-login/route")) as never,
    reset: (await import("@/app/api/demo/reset/route")) as never,
    signup: (await import("@/app/api/auth/signup/route")) as never,
    me: (await import("@/app/api/me/route")) as never,
    consent: (await import("@/app/api/me/consent/route")) as never,
    directory: (await import("@/app/api/directory/route")) as never,
    user: (await import("@/app/api/users/[userId]/route")) as never,
    messages: (await import("@/app/api/messages/route")) as never,
    resolve: (await import("@/app/api/flags/[id]/resolve/route")) as never,
    handshake: (await import("@/app/api/handshake/route")) as never,
    handshakeCode: (await import("@/app/api/handshake/[code]/route")) as never,
    verify: (await import("@/app/api/verify/[code]/route")) as never,
    onbStudent: (await import("@/app/api/onboarding/student/route")) as never,
    onbConsultant: (await import("@/app/api/onboarding/consultant/route")) as never,
  };
  for (const key of ["genuine-consultant", "fake-consultant", "genuine-student", "suspicious-student"]) {
    const r = await call(routes.demoLogin.POST, "POST", "/api/auth/demo-login", { json: { key } });
    expect(r.status).toBe(200);
    tokens[key] = r.body.access_token;
    ids[key] = tokens[key].slice(4);
  }
}, 120000);

describe("demo accounts after first login (auto-seeded, no AI key)", () => {
  it("produces the documented outcomes through the real pipeline", async () => {
    const expected = {
      "genuine-consultant": ["verified", 100, "low"],
      "fake-consultant": ["flagged", 15, "high"],
      "genuine-student": ["verified", 100, "low"],
      "suspicious-student": ["flagged", 45, "high"],
    } as const;
    for (const [key, [status, score, risk]] of Object.entries(expected)) {
      const r = await call(routes.me.GET, "GET", "/api/me", { token: tokens[key] });
      expect(r.status).toBe(200);
      expect([r.body.status, r.body.trustScore, r.body.risk, r.body.onboarded]).toEqual([status, score, risk, true]);
      expect(r.body.reasons.length).toBeGreaterThan(0);
    }
  });

  it("requires sign-in and refuses unknown tokens with a friendly message", async () => {
    const r = await call(routes.me.GET, "GET", "/api/me");
    expect(r.status).toBe(401);
    expect(r.body.error).toBe("Please sign in to continue.");
    expect((await call(routes.me.GET, "GET", "/api/me", { token: "nope" })).status).toBe(401);
  });

  it("shows seeded chat flags to both sides", async () => {
    const asStudent = await call(routes.messages.GET, "GET", `/api/messages?with=${ids["fake-consultant"]}`, { token: tokens["genuine-student"] });
    const asConsultant = await call(routes.messages.GET, "GET", `/api/messages?with=${ids["genuine-student"]}`, { token: tokens["fake-consultant"] });
    for (const r of [asStudent, asConsultant]) {
      const flagged = r.body.messages.find((m: { flags: unknown[] }) => m.flags.length);
      expect(flagged.flags.map((f: { kind: string }) => f.kind).sort()).toEqual(["artificial_urgency", "guarantee_claim", "payment_pressure"]);
    }
  });
});

describe("consent", () => {
  it("shows a consultant only what the student allowed, and no contact details", async () => {
    const r = await call(routes.directory.GET, "GET", "/api/directory", { token: tokens["genuine-consultant"] });
    const tariq = r.body.people.find((p: { name: string }) => p.name === "Tariq Hossain");
    expect(tariq.student.gpa).toBe(3.9); // shared
    expect(tariq.student.targetCountries).toBeUndefined(); // not shared
    expect(JSON.stringify(tariq)).not.toMatch(/555|@demo\.example\.com/);
  });

  it("saves toggles instantly and applies them on the next request", async () => {
    const patch = await call(routes.consent.PATCH, "PATCH", "/api/me/consent", { token: tokens["genuine-student"], json: { shareGpa: false } });
    expect(patch.status).toBe(200);
    const view = await call(routes.user.GET, "GET", `/api/users/${ids["genuine-student"]}`, { token: tokens["genuine-consultant"], params: { userId: ids["genuine-student"] } });
    expect(view.body.card.student.gpa).toBeUndefined();
    expect(view.body.card.student.targetCountries).toEqual(["Germany", "Canada"]);
    await call(routes.consent.PATCH, "PATCH", "/api/me/consent", { token: tokens["genuine-student"], json: { shareGpa: true } });
  });

  it("does not let consultants change student privacy", async () => {
    const r = await call(routes.consent.PATCH, "PATCH", "/api/me/consent", { token: tokens["genuine-consultant"], json: { shareGpa: true } });
    expect(r.status).toBe(403);
  });
});

describe("handshake", () => {
  it("is blocked with the exact reason for a fake consultant", async () => {
    const r = await call(routes.handshake.GET, "GET", `/api/handshake?with=${ids["fake-consultant"]}`, { token: tokens["genuine-student"] });
    expect(r.body).toEqual({ ok: false, reason: "Victor Lane isn't verified. We couldn't find this license number in the registry." });
    const post = await call(routes.handshake.POST, "POST", "/api/handshake", { token: tokens["genuine-student"], json: { otherUserId: ids["fake-consultant"] } });
    expect(post.status).toBe(422);
    expect(post.body.error).toContain("Victor Lane");
  });

  it("is blocked for an unverified viewer", async () => {
    const r = await call(routes.handshake.GET, "GET", `/api/handshake?with=${ids["genuine-consultant"]}`, { token: tokens["suspicious-student"] });
    expect(r.body.ok).toBe(false);
    expect(r.body.reason).toMatch(/Finish your own verification/);
  });

  let code = "";
  it("blocks on an unresolved high-risk chat warning, then allows after the recipient reviews it", async () => {
    // The genuine consultant sends something risky to the genuine student.
    const sent = await call(routes.messages.POST, "POST", "/api/messages", {
      token: tokens["genuine-consultant"],
      json: { recipientId: ids["genuine-student"], body: "I can give you a 100% visa guarantee, pay now!" },
    });
    expect(sent.status).toBe(200);
    expect(sent.body.message.flags.length).toBeGreaterThanOrEqual(2);

    const blocked = await call(routes.handshake.GET, "GET", `/api/handshake?with=${ids["genuine-consultant"]}`, { token: tokens["genuine-student"] });
    expect(blocked.body.ok).toBe(false);
    expect(blocked.body.reason).toMatch(/Amara Okafor has an unresolved high-risk warning/);

    // The sender can't clear their own warning.
    const own = await call(routes.resolve.POST, "POST", "/api/flags/x/resolve", { token: tokens["genuine-consultant"], params: { id: sent.body.message.flags[0].id } });
    expect(own.status).toBe(403);

    for (const f of sent.body.message.flags) {
      const ok = await call(routes.resolve.POST, "POST", `/api/flags/${f.id}/resolve`, { token: tokens["genuine-student"], params: { id: f.id } });
      expect(ok.status).toBe(200);
    }
    const allowed = await call(routes.handshake.GET, "GET", `/api/handshake?with=${ids["genuine-consultant"]}`, { token: tokens["genuine-student"] });
    expect(allowed.body.ok).toBe(true);

    const created = await call(routes.handshake.POST, "POST", "/api/handshake", { token: tokens["genuine-student"], json: { otherUserId: ids["genuine-consultant"] } });
    expect(created.status).toBe(200);
    expect(created.body.created).toBe(true);
    code = created.body.code;
    expect(code).toMatch(/^[A-Za-z0-9]{10}$/);
  });

  it("returns the same code for the same pair, from either side", async () => {
    const again = await call(routes.handshake.POST, "POST", "/api/handshake", { token: tokens["genuine-consultant"], json: { otherUserId: ids["genuine-student"] } });
    expect(again.body).toEqual({ code, created: false });
  });

  it("serves a public proof with names and date only", async () => {
    const r = await call(routes.verify.GET, "GET", `/api/verify/${code}`, { params: { code } });
    expect(r.status).toBe(200);
    expect(r.body.student.name).toBe("Daniel Mensah");
    expect(r.body.consultant.name).toBe("Amara Okafor");
    expect(Object.keys(r.body).sort()).toEqual(["code", "consultant", "createdAt", "student"]);
    expect(JSON.stringify(r.body)).not.toMatch(/@|555|trust_score|3\.7/);
    expect((await call(routes.verify.GET, "GET", "/api/verify/nope12345", { params: { code: "nope12345" } })).status).toBe(404);
  });

  it("lets only the two participants open the handshake page, and unlocks contact details", async () => {
    const outsider = await call(routes.handshakeCode.GET, "GET", `/api/handshake/${code}`, { token: tokens["suspicious-student"], params: { code } });
    expect(outsider.status).toBe(403);
    const asConsultant = await call(routes.handshakeCode.GET, "GET", `/api/handshake/${code}`, { token: tokens["genuine-consultant"], params: { code } });
    expect(asConsultant.status).toBe(200);
    expect(asConsultant.body.other.student.contactEmail).toBe("genuine.student@demo.example.com");
    expect(asConsultant.body.other.student.contactPhone).toBe("+233 24 555 0142");
    // Contact unlocked, but fields the student kept private stay private.
    const dash = await call(routes.directory.GET, "GET", "/api/directory", { token: tokens["genuine-consultant"] });
    const daniel = dash.body.people.find((p: { name: string }) => p.name === "Daniel Mensah");
    expect(daniel.student.contactEmail).toBeDefined();
    const tariq = dash.body.people.find((p: { name: string }) => p.name === "Tariq Hossain");
    expect(tariq.student.contactEmail).toBeUndefined();
  });
});

describe("new accounts without an AI key", () => {
  it("lets a new student sign up, upload a transcript and get a basic-rules result", async () => {
    const signup = await call(routes.signup.POST, "POST", "/api/auth/signup", { json: { fullName: "Lina Park", email: "lina@example.com", password: "supersecret1", role: "student" } });
    expect(signup.status).toBe(200);
    const dup = await call(routes.signup.POST, "POST", "/api/auth/signup", { json: { fullName: "Lina Park", email: "lina@example.com", password: "supersecret1", role: "student" } });
    expect(dup.status).toBe(409);
    expect(dup.body.error).toMatch(/already exists/);

    const { data } = await (backend.anonServer() as { auth: { signInWithPassword: (c: object) => Promise<{ data: { session: { access_token: string } } }> } }).auth.signInWithPassword({ email: "lina@example.com", password: "supersecret1" });
    const token = data.session.access_token;

    const me = await call(routes.me.GET, "GET", "/api/me", { token });
    expect(me.body.onboarded).toBe(false);

    const form = new FormData();
    form.set("fullName", "Lina Park");
    form.set("country", "Singapore");
    form.set("targetCountries", JSON.stringify(["Canada"]));
    form.set("gpa", "3.5");
    form.set("shareGpa", "true");
    form.set("shareTargetCountries", "false");
    form.set("file", new File([new Uint8Array([137, 80, 78, 71])], "transcript.png", { type: "image/png" }));
    const done = await call(routes.onbStudent.POST, "POST", "/api/onboarding/student", { token, form });
    expect(done.status).toBe(200);
    expect(done.body.usedFallback).toBe(true);
    expect(done.body.score).toBe(83);
    expect(done.body.status).toBe("verified");
    expect(done.body.reasons.some((r: { text: string }) => /couldn't read/i.test(r.text))).toBe(true);

    const after = await call(routes.me.GET, "GET", "/api/me", { token });
    expect(after.body.onboarded).toBe(true);
    expect(after.body.consent).toMatchObject({ gpa: true, targetCountries: false, contactUnlocked: false });
  });

  it("rejects wrong file types, oversized files and the wrong role with friendly messages", async () => {
    const bad = new FormData();
    bad.set("businessName", "Test Co"); bad.set("licenseNumber", "LIC-12345"); bad.set("officeAddress", "1 Main Street"); bad.set("website", "test.example.com");
    bad.set("file", new File(["x"], "x.exe", { type: "application/x-msdownload" }));
    const wrongType = await call(routes.onbConsultant.POST, "POST", "/api/onboarding/consultant", { token: tokens["genuine-consultant"], form: bad });
    expect(wrongType.status).toBe(400);
    expect(wrongType.body.error).toMatch(/isn't supported/);

    const big = new FormData();
    big.set("businessName", "Test Co"); big.set("licenseNumber", "LIC-12345"); big.set("officeAddress", "1 Main Street"); big.set("website", "test.example.com");
    big.set("file", new File([new Uint8Array(7 * 1024 * 1024)], "big.png", { type: "image/png" }));
    expect((await call(routes.onbConsultant.POST, "POST", "/api/onboarding/consultant", { token: tokens["genuine-consultant"], form: big })).body.error).toMatch(/too large/);

    const wrongRole = await call(routes.onbStudent.POST, "POST", "/api/onboarding/student", { token: tokens["genuine-consultant"], form: new FormData() });
    expect(wrongRole.status).toBe(403);
  });

  it("verifies a real registry license with basic rules, and flags an unknown one", async () => {
    for (const [email, license, expectStatus] of [["real@example.com", "LIC-77120", "verified"], ["unknown@example.com", "LIC-00000", "flagged"]] as const) {
      await call(routes.signup.POST, "POST", "/api/auth/signup", { json: { fullName: "Sam Ito", email, password: "supersecret1", role: "consultant" } });
      const { data } = await (backend.anonServer() as { auth: { signInWithPassword: (c: object) => Promise<{ data: { session: { access_token: string } } }> } }).auth.signInWithPassword({ email, password: "supersecret1" });
      const form = new FormData();
      form.set("businessName", "Harbor Study Abroad Services"); form.set("licenseNumber", license); form.set("officeAddress", "9 Pier Road, Osaka"); form.set("website", "harbor.example.com");
      form.set("file", new File([new Uint8Array([1, 2, 3])], "license.jpg", { type: "image/jpeg" }));
      const r = await call(routes.onbConsultant.POST, "POST", "/api/onboarding/consultant", { token: data.session.access_token, form });
      expect(r.status).toBe(200);
      expect(r.body.status).toBe(expectStatus);
    }
  });
});

describe("with an AI key", () => {
  async function newConsultant(email: string) {
    await call(routes.signup.POST, "POST", "/api/auth/signup", { json: { fullName: "Kofi Annan", email, password: "supersecret1", role: "consultant" } });
    const { data } = await (backend.anonServer() as { auth: { signInWithPassword: (c: object) => Promise<{ data: { session: { access_token: string } } }> } }).auth.signInWithPassword({ email, password: "supersecret1" });
    return data.session.access_token;
  }
  function licenseForm() {
    const form = new FormData();
    form.set("businessName", "Globe Path Advisory"); form.set("licenseNumber", "LIC-30954"); form.set("officeAddress", "2 River Road, Accra"); form.set("website", "globepath.example.com");
    form.set("file", new File([new Uint8Array([1, 2, 3])], "license.png", { type: "image/png" }));
    return form;
  }
  const gemini = (json: unknown) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] }) }) as Response;

  it("uses the document reading when the model answers with valid JSON", async () => {
    process.env.LLM_API_KEY = "test-key";
    const fetchMock = vi.fn(async () => gemini({ business_name: "Globe Path Advisory", license_number: "LIC-30954", tamper_signals: ["Edited date field"] }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const token = await newConsultant("ai1@example.com");
      const r = await call(routes.onbConsultant.POST, "POST", "/api/onboarding/consultant", { token, form: licenseForm() });
      expect(r.status).toBe(200);
      expect(fetchMock).toHaveBeenCalled();
      expect(r.body.usedFallback).toBe(false);
      expect(r.body.score).toBe(90);
      expect(r.body.status).toBe("flagged"); // the edited-date signal is a high flag
      expect(r.body.reasons.some((x: { text: string }) => /edited date field/.test(x.text))).toBe(true);
    } finally {
      vi.unstubAllGlobals();
      delete process.env.LLM_API_KEY;
    }
  });

  it("falls back to basic rules, with no error, when the model fails or returns junk", async () => {
    process.env.LLM_API_KEY = "test-key";
    try {
      vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
      const a = await call(routes.onbConsultant.POST, "POST", "/api/onboarding/consultant", { token: await newConsultant("ai2@example.com"), form: licenseForm() });
      expect(a.status).toBe(200);
      expect(a.body.usedFallback).toBe(true);
      expect(a.body.status).toBe("verified");

      vi.stubGlobal("fetch", vi.fn(async () => gemini({ unexpected: "shape" })));
      const b = await call(routes.onbConsultant.POST, "POST", "/api/onboarding/consultant", { token: await newConsultant("ai3@example.com"), form: licenseForm() });
      expect(b.status).toBe(200);
      expect(b.body.usedFallback).toBe(true);
    } finally {
      vi.unstubAllGlobals();
      delete process.env.LLM_API_KEY;
    }
  });

  it("keeps sending messages when the model fails, using the rule result", async () => {
    process.env.LLM_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("timeout"); }));
    try {
      const ok = await call(routes.messages.POST, "POST", "/api/messages", { token: tokens["genuine-student"], json: { recipientId: ids["genuine-consultant"], body: "Thanks, Monday works for me." } });
      expect(ok.status).toBe(200);
      expect(ok.body.message.flags).toEqual([]);
      const risky = await call(routes.messages.POST, "POST", "/api/messages", { token: tokens["genuine-student"], json: { recipientId: ids["genuine-consultant"], body: "What is your password?" } });
      expect(risky.body.message.flags.map((f: { kind: string }) => f.kind)).toEqual(["credential_request"]);
    } finally {
      vi.unstubAllGlobals();
      delete process.env.LLM_API_KEY;
    }
  });

  it("adds a subtle AI-found warning only when the rules found nothing high", async () => {
    process.env.LLM_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn(async () => gemini({ flags: [{ risk: "medium", kind: "off_platform_payment", reason: "Asking to move payment to another app is a common warning sign." }] })));
    try {
      const r = await call(routes.messages.POST, "POST", "/api/messages", { token: tokens["genuine-consultant"], json: { recipientId: ids["genuine-student"], body: "Let's continue on another app and settle there." } });
      expect(r.body.message.flags).toHaveLength(1);
      expect(r.body.message.flags[0]).toMatchObject({ kind: "off_platform_payment", source: "ai", risk: "medium" });
    } finally {
      vi.unstubAllGlobals();
      delete process.env.LLM_API_KEY;
    }
  });
});

describe("demo reset", () => {
  it("restores the starting point: no handshakes, original chats and flags, and still works with the same accounts", async () => {
    const reset = await call(routes.reset.POST, "POST", "/api/demo/reset");
    expect(reset.status).toBe(200);
    expect((await backend.db.query("select count(*)::int c from public.handshakes")).rows[0]).toEqual({ c: 0 });
    const msgs = await backend.db.query("select count(*)::int c from public.messages m join public.profiles p on p.id = m.sender_id where p.is_demo");
    expect(msgs.rows[0]).toEqual({ c: 5 });
    const relogin = await call(routes.demoLogin.POST, "POST", "/api/auth/demo-login", { json: { key: "genuine-student" } });
    expect(relogin.status).toBe(200);
    const me = await call(routes.me.GET, "GET", "/api/me", { token: relogin.body.access_token });
    expect(me.body.status).toBe("verified");
  }, 60000);

  it("is switched off when DEMO_MODE is not true", async () => {
    process.env.DEMO_MODE = "false";
    const r = await call(routes.reset.POST, "POST", "/api/demo/reset");
    expect(r.status).toBe(403);
    expect((await call(routes.demoLogin.POST, "POST", "/api/auth/demo-login", { json: { key: "genuine-student" } })).status).toBe(403);
    process.env.DEMO_MODE = "true";
  });
});

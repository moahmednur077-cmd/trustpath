# TrustPath

**Verify before you trust. Both sides.**

TrustPath is a two-sided verification platform. Students applying for foreign scholarships and the consultants who advise them verify each other before they meet. Each side uploads a document, gets a trust score with plain-language reasons, chats with scam warnings visible to both people, and finishes with a shareable, QR-backed "Verified Handshake".

Built with Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui-style components, lucide-react, framer-motion, Supabase (auth, Postgres, private storage), `qrcode` and `zod`.

## What you can do

| Page | What it does |
|---|---|
| `/` | Landing page with the two role buttons and the floating **Demo** button |
| `/signup`, `/login` | Role picker, inline validation, one-click demo accounts |
| `/onboarding` | Guided 3-step wizard for students and consultants, then an animated verification screen |
| `/dashboard` | Trust score ring, "Why this score", warnings, privacy toggles (students), directory of the other side |
| `/chat/[userId]` | Messaging with scam warnings visible to both sides, plus the other person's public card |
| `/handshake/[code]` | Celebration screen with confetti, QR code and both verified names |
| `/verify/[code]` | Public proof page anyone can open on a phone |

## Requirements

- Node.js 20 or newer
- A free [Supabase](https://supabase.com) project
- Optional: a free [Google Gemini](https://aistudio.google.com/app/apikey) API key. Without it the app runs in **no-AI mode** and everything still works (see below).

## 1. Install

```bash
git clone https://github.com/moahmednur077-cmd/trustpath.git
cd trustpath
npm install
```

## 2. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL editor**, paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and run it. It is safe to run more than once. It creates:
   - the 8 tables: `profiles`, `consultant_profiles`, `student_profiles`, `documents`, `flags`, `messages`, `handshakes`, `mock_registry`
   - the **private** storage bucket `documents`
   - seed data: the sample license registry and the four demo accounts, with their verification results, flags and a short chat
3. Check the bucket. Open **Storage**. You should see a bucket named `documents` with **Public bucket switched off**. If it is missing, create it by hand: **New bucket**, name `documents`, leave "Public bucket" off. Do not add any public policies. The app only reads and writes files on the server with the service-role key.
4. Open **Project Settings, API** and copy the project URL, the `anon` key and the `service_role` key.

> Row Level Security is intentionally **off** (a hackathon shortcut). All database access happens in Next.js API routes using the service-role key, and each route checks who is calling. Never expose the service-role key to the browser.

## 3. Configure `.env.local`

Copy the example and fill it in:

```bash
cp .env.example .env.local
```

| Variable | Required | What it is |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | The public `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | The `service_role` key. Server only. Never commit it |
| `LLM_API_KEY` | no | Google Gemini API key. Leave empty for no-AI mode |
| `DEMO_MODE` | yes | `true` or `false`. Turns the demo login and reset endpoints on or off. Use `false` on any public deployment |

`.env.local` is git-ignored. You can also set `GEMINI_MODEL` to use a different Gemini model than the default.

## 4. Run

```bash
npm run dev
```

Open <http://localhost:3000>.

Other commands:

```bash
npm run build       # production build
npm run start       # run the production build
npm run lint        # ESLint
npm run typecheck   # TypeScript
npm test            # unit and API tests (no Supabase needed)
```

## 5. Seed the demo data

There are two ways. Either one gives the same result.

**A. Automatically.** With `DEMO_MODE=true`, the first one-click demo login seeds everything if it is missing. The **Reset demo data** button in the Demo panel restores the starting point at any time.

**B. From the command line:**

```bash
npm run seed
```

This creates (or resets) the four demo accounts, the registry, sample documents, verification results, and a pre-flagged chat. It uses the same verification code as the app and reads `.env.local`.

> The seed block in `supabase/schema.sql` is generated from `lib/core/demo-data.ts`. If you change the demo data, run `npm run gen:sql` to regenerate it.

| Demo account | Email | Outcome |
|---|---|---|
| Genuine Consultant (Amara Okafor) | `genuine.consultant@demo.example.com` | Verified, 100 |
| Fake Consultant (Victor Lane) | `fake.consultant@demo.example.com` | Flagged, high risk, 15 |
| Genuine Student (Daniel Mensah) | `genuine.student@demo.example.com` | Verified, 100 |
| Suspicious Student (Tariq Hossain) | `suspicious.student@demo.example.com` | Flagged, high risk, 45 |

The demo password for all four is `TrustPath-demo-2026!`. You normally never type it: use the Demo button. The exact click path for the 3-minute pitch is in [`docs/DEMO.md`](docs/DEMO.md).

## How verification works

1. **Read.** A vision model (Google Gemini, free tier) reads the uploaded document and returns strict JSON that is validated with `zod`.
2. **Check.** Plain code compares it: license exists in `mock_registry`, business name matches, not expired, form data matches the document, tamper signals. For students: transcript name and GPA match the profile, and duplicate accounts are flagged.
3. **Score.** Points add up to a 0 to 100 trust score. 80 and above is low risk, 50 to 79 medium, below 50 high. A license missing from the registry is always high risk.
4. **Explain.** Every check becomes a plain-language reason (green check, amber warning, red cross).

**Chat flags.** Rule-based checks run first (guarantee claims, "pay now" pressure, artificial urgency, requests for passwords or one-time codes), then the model reviews for anything subtle. Flags are warnings, never verdicts, and both people see them. The person who received a flagged message can mark it as read. A handshake is blocked while either side has an unresolved high-risk flag.

**Consent.** Consultants only ever see the student fields the student allowed (GPA, target countries). One server function builds every public card. Contact details unlock only after a handshake.

### No-AI mode

If `LLM_API_KEY` is missing, or the model fails or times out, TrustPath never shows an error. It falls back to rule-based checks on the submitted form data, and the four seeded demo accounts use pre-stored extraction results. The whole demo works end to end with no key and no cost. When a document could not be read automatically, users see a small "Checked with basic rules" note.

## Project layout

```
app/                    Pages and API routes (App Router)
components/tp/          Design system: Button, Card, Badge, ScoreRing, FlagCard, Stepper, Dropzone, ...
components/ui/          shadcn-style primitives (tooltip, switch, dialog, input, skeleton)
components/*/           Feature components (landing, onboarding, dashboard, chat, handshake, demo)
lib/core/               Pure logic: scoring, flag rules, consent filter, handshake rules, demo data
lib/server/             Server only: Supabase access, LLM adapter, verification, seed
supabase/schema.sql     Tables, private bucket and seed data
scripts/                seed and gen-sql-seed
tests/                  Unit tests and API tests (run against an in-memory Postgres)
docs/DEMO.md            The 3-minute demo script
.kiro/specs/trustpath/  Requirements, design and tasks
```

## Notes and limits

- Scope is exactly the brief: no admin panel, no email notifications, no payments.
- The registry is mock data. Replace `mock_registry` with a real source to go beyond a demo.
- Row Level Security is skipped on purpose. Add it before any real use.
- Set `DEMO_MODE=false` on any public deployment.

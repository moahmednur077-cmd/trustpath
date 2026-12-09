# TrustPath: Design

Implements `requirements.md` (R1-R16) from `BRIEF.md`.

## 1. Architecture

```
Browser (Next.js App Router, client components for interactive UI)
   │  fetch (zod-validated JSON / multipart)
   ▼
Next.js Route Handlers  /app/api/**   (server only, service-role Supabase client)
   ├─ auth guard: reads Supabase session cookie -> current user
   ├─ lib/verification   (LLM extraction + deterministic checks + scoring)
   ├─ lib/flags          (rule engine + LLM review)
   ├─ lib/consent        (single public-card filter)
   ├─ lib/handshake      (eligibility + code + QR)
   └─ lib/llm            (provider adapter, timeout, zod-validated JSON)
   ▼
Supabase: Auth, Postgres, private Storage bucket "documents"
```

- Browser uses the anon key only for Supabase Auth session handling. The browser sends its access token as `Authorization: Bearer <token>` on every `/api` call, and `requireUser` verifies it with the service-role client (no cookie middleware). All data reads and writes go through route handlers using the service-role key (R14.4). RLS is off (R14.5). Each handler calls `requireUser()` and checks ownership or participation.
- Server code lives under `lib/server/*` and imports `server-only` so it cannot be bundled into client code (R1.8).

## 2. Project structure

```
app/
  layout.tsx                 Inter via next/font, Toaster, page-transition wrapper
  page.tsx                   Landing
  (auth)/login/page.tsx
  (auth)/signup/page.tsx
  onboarding/page.tsx        Role-aware wizard + verification progress
  dashboard/page.tsx
  chat/[userId]/page.tsx
  handshake/[code]/page.tsx
  verify/[code]/page.tsx     Public
  api/
    auth/signup, auth/demo-login
    onboarding/consultant, onboarding/student     (multipart upload + verify)
    me, me/consent
    directory
    users/[userId]            (public card)
    messages (GET ?with=, POST)
    handshake (POST), handshake/[code] (GET participants)
    verify/[code] (GET public)
    demo/reset
components/
  ui/                        shadcn primitives (button, card, badge, input, label,
                             switch, tooltip, skeleton, sonner, dialog, sheet, avatar, progress)
  tp/                        TrustPath shared components (Section 4)
  landing/ auth/ onboarding/ dashboard/ chat/ handshake/ demo/
lib/
  utils.ts, constants.ts, schemas.ts (zod), risk.ts (color maps)
  supabase/browser.ts, supabase/admin.ts (server-only)
  server/ auth.ts, llm.ts, verification/{consultant,student,score}.ts,
          flags/{rules,review}.ts, consent.ts, handshake.ts, storage.ts
supabase/
  schema.sql                 Tables + bucket
  seed.ts                    Demo accounts + registry + sample docs (also used by reset)
.env.example  .gitignore  README.md
```

## 3. Design system

### 3.1 Tokens (Tailwind + CSS variables)

| Token | Value | Use |
|---|---|---|
| `navy` / primary | `#0B1F4B` | Headings, primary buttons, hero gradient start |
| `navy-800` | `#12306E` | Hero gradient end, hover |
| `accent` | `#2F6BFF` | Links, focus ring, active step, highlights |
| `surface` | `#FFFFFF` | Cards |
| `canvas` | `#F6F8FC` | Page background |
| `ok` | `#16A34A` (chip: `green-50` bg, `green-700` text) | Verified, pass |
| `warn` | `#F59E0B` (chip: `amber-50` bg, `amber-700` text) | Medium risk, warning |
| `danger` | `#DC2626` (chip: `red-50` bg, `red-700` text) | High risk, fail |

- Font: Inter (variable, latin) bundled through `next/font/local` from `app/fonts/Inter-latin.woff2` (OFL licence file included), `display: swap`. It is the same typeface the brief asks for, and it works on a venue network with no internet and in builds that cannot reach Google Fonts. Heading scale: h1 `text-5xl md:text-6xl font-semibold tracking-tight`; h2 `text-3xl md:text-4xl`; body `text-base` (16px minimum).
- Radius: cards `rounded-2xl`, buttons and inputs `rounded-xl`. Shadow: `shadow-[0_1px_2px_rgba(11,31,75,.04),0_8px_24px_-8px_rgba(11,31,75,.08)]`; hover lift `hover:-translate-y-0.5` with a stronger shadow.
- Hero: `bg-gradient-to-br from-navy via-[#0F2A63] to-navy-800` with a faint radial accent glow and subtle grid pattern.
- Light mode only. Dark variant is not defined.
- Motion constants in `lib/motion.ts`: `fadeUp` (opacity 0->1, y 12->0, 0.35s ease-out), `stagger` (0.06s), page transition (`AnimatePresence`, 0.25s). `prefers-reduced-motion` disables movement and count-up easing.
- Status is never color alone: each chip pairs color with an icon and a word.

### 3.2 Risk mapping (`lib/risk.ts`)

```
Risk low    -> green  (ShieldCheck)   label "Low risk"
Risk medium -> amber  (AlertTriangle) label "Medium risk"
Risk high   -> red    (XOctagon)      label "High risk"
Status Verified -> green, Flagged -> red (high) or amber (medium), Pending -> slate
```

## 4. Shared components (`components/tp/`, built first)

| Component | Props (summary) | Behavior |
|---|---|---|
| `Button` | `variant: primary\|secondary\|ghost`, `size`, `loading`, `disabled`, `disabledReason` | `rounded-xl`; spinner when loading; when disabled with `disabledReason`, wrapped in shadcn Tooltip (wrapper `span` so tooltip works on disabled buttons); focus ring accent |
| `Card` | `interactive?`, `padding` | `rounded-2xl`, border `slate-200/70`, soft shadow, hover lift when `interactive` |
| `Badge` | `tone: ok\|warn\|danger\|info\|neutral`, `icon?` | Soft tinted chip (e.g. `bg-green-50 text-green-700 ring-green-600/20`) |
| `StatusBadge` | `status`, `risk` | Wraps Badge: Pending / Verified / Flagged |
| `ScoreRing` | `score`, `risk?`, `size`, `animate` | SVG ring; `framer-motion` `animate` of `pathLength` and a number counted from 0 via `useMotionValue` + `animate()`; color by risk; accessible `role="img"` label "Trust score 82 out of 100" |
| `FlagCard` | `flag {risk, reason, createdAt, source}` | `border-l-4` in risk color, risk chip, reason, relative time, optional "Why was this flagged?" disclosure |
| `Toast` | via `sonner` themed | `toast.success/error` helpers in `lib/toast.ts`, styled to tokens |
| `Stepper` | `steps[]`, `current`, `variant: wizard\|progress` | `wizard`: progress bar plus numbered step labels; `progress`: animated list with pending/active/done states used on the verification screen |
| `Dropzone` | `accept`, `maxSizeMB`, `value`, `onChange`, `error` | Drag-and-drop and click; validates type/size with zod; image preview via object URL, PDF shows icon, name and size; replace and remove; keyboard accessible |
| `Avatar` | `name` | Initials on a deterministic navy/accent tint |
| `EmptyState` | `icon`, `title`, `hint` | Friendly icon and a one-line hint |
| `SkeletonCard`, `SkeletonRing`, `SkeletonList` | | Match final layout dimensions to avoid shift |
| `PageTransition` | | `AnimatePresence` wrapper keyed on pathname |
| `Logo`, `TopBar`, `UserMenu` | | Shared nav |
| `ChecklistItem` | `state: pass\|warn\|fail`, `text` | Green check, amber warning, red cross icons plus text |
| `Seal` | | "Verified by TrustPath" seal (SVG) |

## 5. Data model (`supabase/schema.sql`)

```
profiles(id uuid pk = auth.users.id, role text check in ('student','consultant'),
         full_name text, email text, is_demo bool default false,
         status text default 'pending' check in ('pending','verified','flagged'),
         trust_score int null, risk text null check in ('low','medium','high'),
         reasons jsonb default '[]',            -- [{state:'pass|warn|fail', text}]
         used_fallback bool default false,      -- true when basic rules were used instead of reading the document
         onboarded bool default false, created_at timestamptz default now())

consultant_profiles(user_id pk fk profiles, business_name, license_number,
         office_address, website)

student_profiles(user_id pk fk profiles, country, target_countries text[], gpa numeric(3,2),
         share_gpa bool default false, share_target_countries bool default false,
         share_contact bool default false, contact_email text, contact_phone text)

documents(id uuid pk, user_id fk, kind check in ('license','transcript'),
          storage_path text, mime text, file_hash text null, extracted jsonb null, created_at)

flags(id uuid pk, user_id fk,                    -- the subject of the flag
      message_id uuid null fk messages,          -- set for chat flags
      risk check in ('low','medium','high'), reason text, source check in ('rule','ai'),
      kind text, resolved bool default false, created_at)   -- source: 'rule' | 'ai' | 'verification'

messages(id uuid pk, sender_id fk, recipient_id fk, body text, created_at)

handshakes(id uuid pk, code text unique, student_id fk, consultant_id fk,
           created_at, unique(student_id, consultant_id))

mock_registry(license_number text pk, business_name, holder_name, status,
              expires_on date, issuing_body)
```

- Storage bucket `documents` is created as private. Paths: `{userId}/{kind}/{uuid}.{ext}`.
- Flag semantics: a flag is "unresolved high risk" when `risk='high' and resolved=false`. Profile flags (`message_id is null`) come from verification. Chat flags reference a message and apply to the sender.
- Contact fields live on `student_profiles` and are returned only through the consent function (Section 8).

## 6. API contract (all zod-validated; JSON unless noted)

| Route | Method | Purpose | Notes |
|---|---|---|---|
| `/api/auth/signup` | POST | Create user and profile with role | Returns session via Supabase client sign-in |
| `/api/auth/demo-login` | POST `{key}` | Sign in a seeded account | Allowed only when `DEMO_MODE=true`; `key` in 4 fixed values; returns session tokens |
| `/api/demo/reset` | POST | Re-run seed | Same demo-mode guard |
| `/api/onboarding/consultant` | POST multipart | Save details, upload license, run verification | Returns `{score,risk,status,reasons,usedFallback}` |
| `/api/onboarding/student` | POST multipart | Save details and consent, upload transcript, verify | Same return shape |
| `/api/me` | GET | Own profile, score, reasons, flags | |
| `/api/me/consent` | PATCH | Update one or more share toggles | `share_contact` accepted but contact stays locked until handshake |
| `/api/directory` | GET | Other side's profile cards | Passes through consent filter |
| `/api/users/[userId]` | GET | Public card | Consent filter plus handshake check |
| `/api/messages` | GET `?with=id` / POST | List and send | POST runs flag engine; returns message and flags |
| `/api/handshake` | GET `?with=id` / POST `{otherUserId}` | GET: eligibility and the exact reason when blocked. POST: create (or return the existing) handshake | POST answers `422` with the reason when blocked |
| `/api/flags/[id]/resolve` | POST | The person who received a flagged message marks the warning as read | Sender cannot clear their own flag (403) |
| `/api/handshake/[code]` | GET | Participant view | Participants only |
| `/api/verify/[code]` | GET | Public proof data | Names, badges, date only |

A shared `apiHandler()` wrapper parses input with zod, catches errors, and returns `{error: "friendly message"}` with the right status code. The UI never shows raw error text.

## 7. Verification pipeline (`lib/server/verification`)

### 7.1 LLM adapter (`lib/server/llm.ts`)
- `callVisionJson({prompt, image, schema, timeoutMs=20000})`: sends the image and a strict-JSON instruction, parses the output, validates with the zod schema, and retries once on invalid JSON. Throws `LlmError` on timeout, HTTP failure or invalid output.
- `callTextJson({prompt, schema})` for chat review.
- Default provider is Google Gemini (free tier) vision, called only from this single adapter file, so it can be swapped by changing that file. The key comes from `LLM_API_KEY`, which is optional. `isAiEnabled()` returns false when the key is missing, and callers then use no-AI mode (7.6).

### 7.2 Extraction schemas (zod)
```
LicenseExtraction = { business_name, license_number, holder_name?, expiry_date? (ISO),
                      issuing_body?, tamper_signals: string[] }
TranscriptExtraction = { student_name, gpa (number), institution?, tamper_signals: string[] }
```
`tamper_signals` are short phrases the model reports (for example "font mismatch near the GPA", "edited date", "pasted logo edges"). They are inputs to the checks, not verdicts.

### 7.3 Consultant checks and scoring

| Check | Points | Pass condition | Reason text when not passing |
|---|---|---|---|
| License exists in registry | 40 | `mock_registry` has the license number | "We couldn't find this license number in the registry." (fail) |
| Business name matches | 20 | Normalized name equals registry name (case/punctuation-insensitive; fuzzy >= 0.9 passes, 0.7-0.9 warns with half points) | "The business name differs from the registry." |
| Not expired | 15 | `expires_on` >= today | "This license appears to be expired." |
| Form matches document | 15 | Name and license number from the form match the extracted values | "The details you typed don't match your document." |
| No tamper signals | 10 | `tamper_signals` empty | "The document shows signs of editing." |

### 7.4 Student checks and scoring

| Check | Points | Pass condition |
|---|---|---|
| Name matches transcript | 30 | Normalized names equal (fuzzy as above) |
| GPA matches transcript | 30 | `abs(form - extracted) <= 0.05`; difference up to 0.3 warns with half points |
| No tamper signals | 25 | `tamper_signals` empty |
| No duplicate account | 15 | No other student with the same normalized name plus same GPA, or the same document hash (SHA-256 of file) |

A duplicate raises a flag of kind `duplicate_account`.

### 7.5 Score, risk, status (`score.ts`)
- `score = sum(points)` (0-100), rounded.
- Risk: `>= 80 low`, `50-79 medium`, `< 50 high`. Any failed registry-existence check forces `high`.
- Status after verification: `verified` if risk is `low` and no unresolved high flag; otherwise `flagged`. Before submission: `pending`.
- Every non-pass check yields a profile flag (`fail` -> high, `warn` -> medium) with the plain reason, except checks that could not run (`soft`, the document was unreadable) and checks that fail only because another check failed (`derived`, for example the business-name and date checks when the license is not in the registry). Those two kinds are listed in the reasons but create no flag of their own. Every check yields a reason item (pass/warn/fail) for the "Why this score" card.

### 7.6 Fallback behavior
If extraction throws `LlmError`: mark document-dependent checks (form-matches-document, tamper, transcript name/GPA) as `warn` with text "We couldn't read the document automatically", award 80% of that check's points (so a user is not punished for a tool limit, and a clearly labeled basic-rules result stays usable), run the registry and expiry checks on the form data (license number from the form), set `usedFallback=true`, and include a plain note in reasons. The result is still stored. The UI shows a subtle "Checked with basic rules" note (no error). Seeded demo documents have pre-recorded extractions (`documents.extracted`) so demos work with no LLM key. If a document has stored extraction and the LLM is unavailable, use the stored value.

**No-AI mode (`LLM_API_KEY` missing).** `isAiEnabled()` is false, so no LLM call is attempted and no error is raised. The pipeline then works like this:
1. For the four seeded demo accounts, the stored `documents.extracted` result stands in for the LLM extraction. The deterministic checks (7.3, 7.4) run on it unchanged, so the demo accounts get the outcomes in 7.7.
2. For any other account, there is no extraction. The pipeline runs rule-based checks on the submitted form data as in the fallback above (registry and expiry checks from the form values, document-dependent checks marked "could not be read automatically", `usedFallback=true`).
3. Chat flagging uses the rule engine only (9.1). The LLM second pass (9.2) is skipped.
4. The UI shows no error. It shows the same subtle "Checked with basic rules" note as the fallback.

The whole demo (four logins, dashboards, chat flags, handshake allowed and blocked, public verify page, reset) works end to end with no key and no cost.

### 7.7 Demo account outcomes (seed)
| Account | Data | Expected |
|---|---|---|
| Genuine Consultant | License in registry, name matches, valid, clean doc | 100, low, Verified |
| Fake Consultant | License number missing from registry, edited-doc tamper signal | 15 (only the form-matches-document check passes), high, Flagged |
| Genuine Student | Name and GPA match transcript, clean | 100, low, Verified |
| Suspicious Student | GPA 3.9 on form vs 2.9 on transcript, tamper signal | 45, high, Flagged (name 30, GPA 0, tamper 0, no duplicate 15). The duplicate check is implemented and unit-tested but not part of the seed, so the demo has no fifth hidden account |

## 8. Consent and public card (`lib/server/consent.ts`)

`getPublicCard(viewer, subject)` is the only function that builds another user's data for the UI.

```
base      = { id, name, role, status, trust_score, risk, initials }
consultant subject -> base + { business_name, website, country? }   (all public by design)
student subject viewed by consultant ->
   base + (share_gpa ? {gpa} : {}) + (share_target_countries ? {target_countries} : {})
contact   -> only if a handshake exists between viewer and subject (student's contact_email/phone)
```
Used by `/api/directory`, `/api/users/[userId]`, chat side panel and handshake page. The student's own view shows all their fields. Fields not shared are omitted (not null), and the UI shows "Not shared" text with a lock icon.

## 9. Flag engine (`lib/server/flags`)

### 9.1 Rule engine (runs first, synchronous)
| Kind | Examples matched (case-insensitive regex) | Risk |
|---|---|---|
| `guarantee_claim` | "100% guarantee", "guaranteed visa", "guaranteed scholarship", "sure approval" | high |
| `payment_pressure` | "pay now", "send money today", "transfer immediately", "pay to secure" | high |
| `artificial_urgency` | "last chance", "only today", "offer ends", "act now", "expires tonight" | medium |
| `credential_request` | "password", "OTP", "one-time code", "PIN", "login details" | high |

Each rule has a plain reason, such as "Promising a guaranteed visa isn't something anyone can honestly do." Flags say "may be risky", never "is a scam".

### 9.2 LLM review (second pass)
Runs for messages the rules did not flag high. `callTextJson` with schema `{ flags: [{risk, kind, reason}] }`. It receives the message and last few messages for context. Failure or timeout is swallowed and the rule result is used (R11.13). The send endpoint does not wait longer than a 6 s budget for the LLM pass.

### 9.3 Storage and display
Flags are inserted with `message_id`, `user_id = sender`, `source = rule|ai`. `GET /api/messages` returns each message with its flags, so both sides see the same banners. Banner copy: warning icon, reason, and "Why was this flagged?" disclosure explaining "Our checks look for patterns scammers often use. This is a warning, not a verdict."

## 10. Handshake (`lib/server/handshake.ts`)

`checkEligibility(a, b)` returns `{ok:true}` or `{ok:false, reason}` with the first failing rule:
1. Users must be one student and one consultant. -> "A handshake needs one student and one consultant."
2. Viewer not verified. -> "Finish your verification first."
3. Other side not verified. -> "{Name} hasn't been verified yet."
4. Unresolved high-risk flag on either side (profile or chat). -> "{Name} has an unresolved high-risk warning: {reason}."

On success: reuse an existing handshake for the pair, else insert with `code = nanoid(10)` URL-safe (retry on unique collision). QR is generated client or server with `qrcode.toDataURL(publicUrl)` where `publicUrl = {origin}/verify/{code}`. `/handshake/[code]` runs `canvas-confetti` once on mount (respecting reduced motion).

Client: `HandshakeButton` fetches eligibility through `GET /api/handshake?with=` (or reuses `/api/users/[id]` data) to render the disabled state with the tooltip reason before click.

## 11. Page designs

### 11.1 Landing `/`
Navy gradient hero (tagline h1, subline, two large buttons "I'm a student" / "I'm a consultant" with icons, plus a small trust-score ring preview). "How it works" 3 steps (Verify `ScanSearch`, Flag `Flag`, Handshake `Handshake`) with connectors. "Why TrustPath" three Cards (Two-sided trust, You control your data, AI that explains itself). Footer with logo, tagline and short links. Floating `DemoButton` bottom-right. Sections reveal with `whileInView` fade-up.

### 11.2 Auth
Centered Card on canvas background with logo. Signup: `RoleCards` (two large radio-cards with icons `GraduationCap` / `Briefcase`, selected state with accent ring and check), full name, email, password, submit. Login: email, password, link to signup, Demo button. `react-hook-form` + `zodResolver` with inline errors.

### 11.3 Onboarding wizard
`Stepper variant=wizard` at the top (progress bar + step names). Content in a Card with `AnimatePresence` slide between steps. Footer has Back (ghost) and Next (primary, disabled with reason until valid). State kept in a single form store so back and forward keep data. Privacy note (lock icon): "We never ask for your home address, personal finances or personal social media." Step 3 for students: three `Switch` rows each with title and a one-line explanation; contact row locked with a lock icon and text "Unlocks after a Verified Handshake". Review step lists data with edit links. Submit moves to `VerificationProgress` (Stepper `progress`), which starts the API call at the same time as the animation. Each step's minimum display time is about 900 ms. Final step waits for the API result. Reveal: ring counts up, status badge, reasons preview, button to dashboard.

### 11.4 Dashboard
Top bar. Grid: left column (ring card with status badge and short summary; "Why this score" checklist; Flags panel; for students, Privacy card with switches), right column (Directory with search-free list of ProfileCards, each with Avatar, name, verified badge, score and "Message"). Skeletons per card while `/api/me` and `/api/directory` load. Empty states: no flags ("All clear. Nothing flagged."), empty directory ("No one to show yet."). A pending user sees a prompt to finish onboarding. `Start Handshake` is on each profile card and in chat.

### 11.5 Chat
Two-pane on desktop (conversation, side panel); side panel becomes a bottom sheet on mobile. Header with other person's name, badge, and Handshake button. Bubbles: own right (navy), other left (white). Warning banner under bubble: amber or red soft background, left icon, reason, "Why was this flagged?" disclosure. Composer with Enter to send, shows sending state. Polling every 3 s with `visibilitychange` pause. Auto-scroll to latest. Quick suggestion chips for demos are not included (scope).

### 11.6 Handshake and verify
`/handshake/[code]`: confetti, headline "Handshake complete", QR in a Card with "Scan to see proof", both names with verified badges and a Copy link button (toast), contact details revealed section for each side (consent-filtered, unlocked). `/verify/[code]`: public, mobile-first, `Seal`, two Verified badges, both names, date, and short copy "These two people verified each other on TrustPath". No login, no private fields. Not-found state with icon and hint.

### 11.7 Demo panel
`DemoButton` (fixed bottom-right pill) opens a `Sheet`/popover with 4 `DemoAccountCard`s (avatar, name, one-line description, "Log in" button with loading) and a `Reset demo data` ghost button with a confirm `Dialog`. Login calls `/api/auth/demo-login`, sets the session with `supabase.auth.setSession`, navigates to `/dashboard`.

## 12. Error handling and loading rules

| Situation | Behavior |
|---|---|
| LLM timeout/invalid/failed | Rule-based fallback, result still produced; subtle note; never a raw error |
| Upload too large or wrong type | Inline Dropzone error and no request |
| API failure | Error toast with plain message, buttons return to enabled |
| Unauthorized | Redirect to `/login` |
| Unknown code or user | Friendly not-found state |
| Slow data | Skeletons with matching layout |

## 13. Seed and reset (`supabase/seed.ts`)
- Idempotent. Creates (or resets) four auth users with fixed emails and a known password stored only in server config, `is_demo=true`.
- Creates `mock_registry` rows: genuine consultant license (valid, future expiry), two filler valid licenses, one expired license, and none for the fake consultant's number.
- Uploads four sample document images to the `documents` bucket with stored `extracted` JSON so verification works without an LLM key.
- Reset: delete messages, flags, handshakes for demo users, clear verification results, and re-run onboarding data and verification for each account so all four start verified or flagged as in 7.7. Pre-seed one short conversation containing a flagged message so chat looks alive after reset.
- Guarded by `DEMO_MODE=true`. `DEMO_MODE` is the required fifth variable in `.env.example` (`true` or `false`) and is documented in the README. When it is not `true`, the demo-login and reset endpoints refuse requests.

## 14. Quality, accessibility, performance
- Text >= 16px, contrast AA on all chips, focus-visible rings, labels on inputs, `aria-live` for toasts and progress steps.
- No lorem ipsum or placeholders. All copy reviewed against the brief's plain-language rule.
- Images and fonts optimized. Pages split by route. Confetti and QR libs loaded dynamically on the handshake page.
- Verification: `tsc --noEmit`, `next lint` and `next build` pass. Manual walkthrough of the demo script (below) on a 1280x720 viewport and a 390px mobile viewport.

### Demo script (acceptance walkthrough)
1. Landing -> Demo -> Genuine Student -> dashboard shows Verified, directory lists consultants.
2. Message Genuine Consultant. Send "I can give you a 100% visa guarantee, pay now" from the consultant side and see the red banner on both sides.
3. Genuine Student with Fake Consultant: Start Handshake disabled with exact reason.
4. Genuine Student with Genuine Consultant: Start Handshake -> confetti, QR -> open `/verify/[code]` on a phone.
5. Suspicious Student login shows Flagged with plain reasons.
6. Reset demo data returns to the initial state.

## 15. Implementation notes (added while building)

- **Floating-point care.** GPA differences are rounded to 3 decimals before comparing, so 3.70 vs 3.65 is exactly 0.05 apart. A unit test covers this.
- **Contact details.** They unlock when a handshake exists between the two users. The student's "Share contact details" switch is shown locked and reflects that state. It is not an independent opt-in (R12.3).
- **Warning review.** To make "unresolved high-risk flag" meaningful without an admin panel, the recipient of a flagged message can mark it as read (`/api/flags/[id]/resolve`). A sender cannot clear their own flag, and verification flags cannot be cleared this way.
- **Demo accounts always use stored readings.** Seeded documents carry their pre-stored extraction, so the four accounts behave identically with or without an AI key.
- **Tests.** Pure logic (`lib/core`) has unit tests. `tests/integration.test.ts` runs the real route handlers against the real `supabase/schema.sql` in an in-memory Postgres (PGlite) through a small fake of the Supabase client, covering seed, login, consent, flags, handshake, public proof, onboarding in no-AI mode, and reset.
- **SQL seed.** The seed block in `supabase/schema.sql` is generated by `npm run gen:sql` from the same data and scoring code the app uses.

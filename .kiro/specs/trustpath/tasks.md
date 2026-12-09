# TrustPath: Implementation Tasks

Order follows the brief: design system and shared components first, then the pages. Requirement references (R#) point to `requirements.md`. Section references point to `design.md`.

## Phase 0. Project setup

- [x] 0.1 Scaffold Next.js (App Router, TypeScript, Tailwind, ESLint) in the repo root. _R1.1, R1.2_
- [x] 0.2 Install dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `framer-motion`, `lucide-react`, `qrcode`, `zod`, `react-hook-form`, `@hookform/resolvers`, `sonner`, `canvas-confetti`, `nanoid`, `server-only`, `clsx`, `tailwind-merge`, `class-variance-authority`. Add `@types/qrcode`, `@types/canvas-confetti`. _R1.2-R1.5_
- [x] 0.3 Initialize shadcn/ui and add primitives: button, card, badge, input, label, switch, tooltip, skeleton, dialog, sheet, avatar, progress, checkbox, select, popover. _R1.2_
- [x] 0.4 Add `.env.example` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LLM_API_KEY`, `DEMO_MODE` (all five required lines; `DEMO_MODE` is `true` or `false`). _R1.6_
- [x] 0.5 Update `.gitignore` to exclude `node_modules` and `.env.local` (keep existing entries; confirm `.env.example` stays tracked). _R1.7_
- [x] 0.6 Create folder structure from Section 2 and `lib/supabase/browser.ts`, `lib/supabase/admin.ts` (server-only, service role). _R1.8, R14.4_

## Phase 1. Design system and shared components (build first)

- [x] 1.1 Tokens: set Tailwind theme colors (navy `#0B1F4B`, accent `#2F6BFF`, canvas `#F6F8FC`, ok `#16A34A`, warn `#F59E0B`, danger `#DC2626`), radius, shadows and gradient utilities in `tailwind.config.ts` and `globals.css`. _R2.2, R2.4, R2.6_
- [x] 1.2 Load Inter with `next/font` in `app/layout.tsx`; set heading scale and 16px body minimum; light-mode only. _R2.1, R2.6, R16.6_
- [x] 1.3 `lib/motion.ts` (fadeUp, stagger, page transition, reduced-motion handling) and `PageTransition` wrapper in the root layout. _R2.7_
- [x] 1.4 `lib/risk.ts`: risk and status to tone, color, icon, label maps. _R2.3, Section 3.2_
- [x] 1.5 `Button` with primary, secondary, ghost, sizes, `loading` spinner and `disabledReason` tooltip (wrapper span). _R2.5, R15.1_
- [x] 1.6 `Card` with `rounded-2xl`, subtle border, soft shadow, `interactive` hover lift. _R2.4_
- [x] 1.7 `Badge` and `StatusBadge` (Pending / Verified / Flagged) with soft tinted chips and icons. _R2.3_
- [x] 1.8 `ScoreRing` with SVG progress, count-up from 0, risk color, accessible label, reduced-motion support. _R2.8_
- [x] 1.9 `FlagCard` with colored left border, risk chip, plain reason, relative time, optional "Why was this flagged?" disclosure. _R8.5, R10.2_
- [x] 1.10 `Toast`: themed `sonner` Toaster in layout plus `lib/toast.ts` helpers for success and error. _R2.10_
- [x] 1.11 `Stepper` with `wizard` (progress bar, step labels) and `progress` (animated pending/active/done list) variants. _R5.1, R7.1, R7.2_
- [x] 1.12 `Dropzone`: drag-and-drop and click, zod type and size validation, image preview and PDF fallback preview, replace and remove, keyboard access. _R5.3, R14.6_
- [x] 1.13 Supporting components: `Avatar` (initials), `EmptyState`, `SkeletonCard`/`SkeletonRing`/`SkeletonList`, `ChecklistItem`, `Seal`, `Logo`, `TopBar`, `UserMenu`. _R2.9, R2.11, R8.2, R8.4_
- [ ] 1.14 Temporary `/_kit` preview route (removed before finishing) to review every component in all states on a projector-size viewport. Verify contrast, focus rings and mobile layout. _R2, R15, R16.6_ **Not done.** No browser could reach the sandbox server, so the temporary preview route was skipped. Components are exercised by the real pages instead.

## Phase 2. Backend foundation

- [x] 2.1 Write `supabase/schema.sql`: tables `profiles`, `consultant_profiles`, `student_profiles`, `documents`, `flags`, `messages`, `handshakes`, `mock_registry` with constraints from Section 5, and create the private `documents` bucket. No RLS. _R14.1-R14.3, R14.5_
- [x] 2.2 `lib/schemas.ts`: zod schemas for signup, login, onboarding payloads, consent patch, message, handshake request, extraction results, flag results. _R1.5, R14.6_
- [x] 2.3 `lib/server/auth.ts`: `requireUser()` reading the Supabase session, role helpers, and an `apiHandler()` wrapper (zod parse, friendly error JSON, status codes). _R14.5_
- [x] 2.4 `lib/server/storage.ts`: upload to the private bucket, read bytes server-side, file type and size checks, SHA-256 hash. _R14.3, R14.6_
- [x] 2.5 `lib/server/llm.ts`: single adapter file with Google Gemini (free tier) vision as the default provider (swappable by editing this file), using the optional `LLM_API_KEY`, with `callVisionJson`, `callTextJson` and `isAiEnabled()`, 20 s timeout, zod validation, one retry, `LlmError`. _R11.1, R16.2, Section 7.1_

## Phase 3. Verification and AI engines

- [x] 3.1 Extraction schemas and prompts for license and transcript. _R11.1_
- [x] 3.2 Consultant checks: registry exists, name match (normalized and fuzzy), not expired, form-vs-document match, tamper signals. _R11.2_
- [x] 3.3 Student checks: name match, GPA match with tolerance, tamper signals, duplicate account detection (name plus GPA, document hash). _R11.3_
- [x] 3.4 `score.ts`: points, trust score 0-100, risk bands, status rule, plain reasons with pass/warn/fail, profile flag creation. _R11.4, R11.5_
- [x] 3.5 Fallback path: on `LlmError`, use stored extraction if present, else rule-based checks with "could not be read automatically" warnings and `usedFallback`. _R11.7, R16.2_
- [x] 3.6 Flag rule engine: guarantee claims, pay-now pressure, artificial urgency, credential requests, with plain reasons and risk levels. _R11.9, R11.11, R11.12_
- [x] 3.7 LLM flag review (second pass, 6 s budget) merged with rule results; failure falls back silently to rules. _R11.10, R11.13_
- [x] 3.8 Consent module `getPublicCard(viewer, subject)` with handshake-gated contact. _R12_
- [x] 3.9 Handshake module: `checkEligibility` with exact plain reasons, code generation, idempotent creation. _R13.1-R13.4_
- [x] 3.10 Quick unit checks of scoring, rule engine and eligibility using demo inputs (run with a script; no test framework needed unless requested). _R11, R13_ Done as vitest suites in `tests/` (unit tests for scoring, consent, handshake rules and flag rules, plus API tests).

## Phase 4. API routes

- [x] 4.1 `POST /api/auth/signup` and session handling. _R4_
- [x] 4.2 `POST /api/onboarding/consultant` and `/student` (multipart, upload, save, verify, return result). _R5, R6, R7, R11_
- [x] 4.3 `GET /api/me`, `PATCH /api/me/consent` (contact stays locked until handshake). _R8.6, R12_
- [x] 4.4 `GET /api/directory` and `GET /api/users/[userId]` via the consent filter. _R8.7, R10.4, R12.2_
- [x] 4.5 `GET`/`POST /api/messages` with flag engine on send and flags returned for both sides. _R10, R11.8_
- [x] 4.6 `GET`/`POST /api/handshake`, `GET /api/handshake/[code]` (participants only), `GET /api/verify/[code]` (public, minimal fields). _R13_
- [x] 4.7 `POST /api/auth/demo-login` and `POST /api/demo/reset`, guarded by `DEMO_MODE`. _R9.7_

## Phase 5. Seed and demo data

- [x] 5.1 Create sample document images for the four accounts (genuine and edited-looking license, matching and mismatching transcripts) and store pre-recorded extractions. _R9.6, Section 7.6_
- [x] 5.2 `supabase/seed.ts`: four accounts (Genuine Consultant, Fake Consultant, Genuine Student, Suspicious Student), `mock_registry` sample rows, onboarding data, verification results, one pre-seeded chat with a flagged message. Idempotent. _R9.6, Section 13_
- [x] 5.3 Wire reset: re-run seed from `/api/demo/reset`. _R9.5_
- [x] 5.4 Build no-AI mode and the pre-stored results for the four demo accounts. _R11.7, R9.6, Section 7.6_
  - [x] 5.4.1 Write one stored extraction result per demo document (license for Genuine Consultant and Fake Consultant, transcript for Genuine Student and Suspicious Student), validated against the zod extraction schemas, and save them in `documents.extracted` during seed. Values must produce the outcomes in design 7.7.
  - [x] 5.4.2 In the verification pipeline, when `isAiEnabled()` is false, use the stored extraction for the demo accounts and run the normal deterministic checks and scoring on it. Make no LLM call.
  - [x] 5.4.3 For non-demo accounts with no key, run rule-based checks on the submitted form data, mark document-dependent checks "could not be read automatically", and set `usedFallback`.
  - [x] 5.4.4 In the chat flag engine, skip the LLM second pass when `isAiEnabled()` is false and use rule results only.
  - [x] 5.4.5 Confirm the UI shows the subtle "Checked with basic rules" note and no error in no-AI mode.
  - [x] 5.4.6 Verify with `LLM_API_KEY` unset: the four demo logins, dashboards, onboarding of a new account, chat flags, handshake allowed and blocked, the public verify page and reset all work with no network call to the LLM.
- [x] 5.5 Confirm the expected outcomes: Genuine Consultant Verified, Fake Consultant Flagged high, Genuine Student Verified, Suspicious Student Flagged. _R9.6_

## Phase 6. Pages (use shared components only)

- [x] 6.1 Landing `/`: navy gradient hero with tagline, subline and two role buttons; "How it works" (Verify, Flag, Handshake) with icons; "Why TrustPath" three cards; footer; scroll-in animations. _R3_
- [x] 6.2 Demo panel: floating "Demo" button, panel with four one-click accounts and descriptions, "Reset demo data" with confirm; mount on landing and login. _R9.1-R9.5, R3.7, R4.6_
- [x] 6.3 Auth `/signup` and `/login`: centered card, two-card role picker, inline zod validation, loading and error toasts, role from query, routing rules. _R4_
- [x] 6.4 Onboarding wizard shell: Stepper progress bar, animated step transitions, persistent form state, Back/Next with disabled reasons. _R5.1, R5.6, R6.1, R6.6_
- [x] 6.5 Consultant steps: Business details (with privacy note), Upload license (Dropzone), Review and submit. _R5.2-R5.5_
- [x] 6.6 Student steps: About you, Upload transcript, Privacy with toggles and locked contact. _R6.2-R6.5_
- [x] 6.7 Verification progress screen: animated "Reading your document", "Checking the registry", "Calculating trust score", tied to the API call, then reveal with ring, badge and dashboard button; fallback never shows raw errors. _R7_
- [x] 6.8 Dashboard: top bar, ScoreRing with status badge, "Why this score" checklist, Flags panel, student privacy toggles with instant save and toast, directory of profile cards with Message button, Start Handshake with tooltip, skeletons and empty states, mobile layout. _R8_
- [x] 6.9 Chat `/chat/[userId]`: bubbles layout, warning banners with "Why was this flagged?", flags visible to both sides, side panel public card (sheet on mobile), polling, sending state, empty state, handshake button. _R10_
- [x] 6.10 `/handshake/[code]`: confetti, QR (dynamic import), both names with badges, copy link, unlocked contact section, not-found state. _R13.5, R13.7, R13.8_
- [x] 6.11 `/verify/[code]`: public mobile-first proof page with both Verified badges, names, date and "Verified by TrustPath" seal; no private data. _R13.6, R13.7_
- [x] 6.12 Route protection and redirects (unauthenticated to `/login`, unfinished onboarding to wizard). _R4.5, R8.1_

## Phase 7. Polish and verification

- [x] 7.1 Remove the `/_kit` preview route. Search the repo for lorem ipsum, "TODO", placeholder text and unstyled elements. _R16.3_ (No preview route was created, so there was nothing to remove. A search for lorem ipsum, TODO and placeholder text found none.)
- [x] 7.2 Copy review: plain language, no jargon, no raw JSON visible, flags worded as warnings. _R2.12, R11.12_
- [ ] 7.3 Responsive pass at 1280x720 (projector) and 390px (phone) for every page. Check contrast, focus states, reduced motion. _R2.6, R16.6_ **Not done.** The responsive, contrast and focus pass needs a browser. Layouts use responsive Tailwind classes and 16px minimum text, but they have not been looked at on 1280x720 or 390px.
- [x] 7.4 Failure drills: unset `LLM_API_KEY` and confirm onboarding, verification and chat still work through fallback; trigger API errors and confirm toasts. _R16.2_ Covered by tests: no key, model failure, invalid model output, and chat sending when the model fails.
- [ ] 7.5 Run the demo script from `design.md` Section 14 end to end, including the blocked and allowed handshake, the public verify page on a phone-width viewport, and reset. _R16.5_ **Partly done.** The whole demo path (login, consent, flags, blocked and allowed handshake, public proof, reset) is covered by `tests/integration.test.ts` at API level. It has not been clicked through in a browser or on a phone.
- [x] 7.6 Scope check: confirm there is no admin panel, email notification or payment code. _R16.1_
- [x] 7.7 Run `tsc --noEmit`, `next lint`, `next build`; fix all errors. _R16.7_
- [x] 7.8 Write `README.md`: setup, Supabase schema and seed steps, env vars, demo mode, demo script. _R1.6, R9_

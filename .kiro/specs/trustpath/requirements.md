# TrustPath: Requirements

Source: `BRIEF.md` (the complete product brief). Every section of the brief is covered below, in order: Tech, Design System, Pages, Demo Mode, Functionality, Quality Rules.

**Product.** TrustPath is a two-sided verification platform. Students applying for foreign scholarships and the consultants who advise them verify each other before meeting.
**Tagline.** "Verify before you trust. Both sides."
**Context.** Hackathon product judged live on a projector. The UI must look like a polished, modern startup product (Stripe / Linear / Vercel). Visual quality and ease of use have equal priority with functionality.

## Glossary

- **Student / Consultant**: the two user roles.
- **Trust Score**: integer 0-100 computed from deterministic checks.
- **Risk**: `low`, `medium` or `high`, derived from the score and flags.
- **Status**: `Pending`, `Verified` or `Flagged`.
- **Flag**: a warning on a profile or chat message. Never a final verdict.
- **Handshake**: a mutual verification record between one verified student and one verified consultant, with a unique code, QR and public proof page.
- **Public card**: the subset of a user's fields visible to the other side.
- **Registry**: the `mock_registry` table of sample consultant licenses.

---

## R1. Tech stack (brief: TECH)

**User story:** As the team, we want a fixed, fast-to-build stack so the demo is reliable.

Acceptance criteria:
1. The app SHALL use Next.js (App Router) with TypeScript.
2. The app SHALL use Tailwind CSS and shadcn/ui components, with lucide-react for icons.
3. The app SHALL use framer-motion for animation.
4. The app SHALL use Supabase for auth, Postgres, and a private storage bucket named `documents`.
5. The app SHALL use the `qrcode` package to generate QR codes and `zod` for all schema validation.
6. The repo SHALL contain `.env.example` listing exactly: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LLM_API_KEY`, `DEMO_MODE` (`true` or `false`; R9.7 uses it to turn the demo endpoints on or off).
7. The repo SHALL contain a `.gitignore` that excludes `node_modules` and `.env.local`.
8. The service-role key and LLM key SHALL be used only in server code and never be sent to the browser.

## R2. Design system (brief: DESIGN SYSTEM)

**User story:** As a judge viewing a projector, I want a polished, consistent interface so the product feels like a real startup.

Acceptance criteria:
1. **Font.** The app SHALL use Inter through `next/font`, with large, confident headings and generous whitespace.
2. **Colors.** The theme SHALL define: primary deep navy `#0B1F4B`; backgrounds white and soft gray `#F6F8FC`; one accent blue `#2F6BFF`; verified green `#16A34A`; medium-risk amber `#F59E0B`; high-risk red `#DC2626`.
3. **Status chips.** Status chips SHALL use soft tinted backgrounds with darker text (for example green-50 background with green-700 text; matching amber and red variants).
4. **Cards.** Cards SHALL use `rounded-2xl`, a subtle border, a soft shadow, and a hover lift.
5. **Buttons.** Buttons SHALL be `rounded-xl` with primary, secondary and ghost variants, a loading spinner state, and a disabled state. A disabled button SHALL show a tooltip explaining why it is disabled.
6. **Theme and layout.** The app SHALL be light mode only, with a clean navy gradient hero, and SHALL be fully responsive and mobile friendly.
7. **Motion.** Route changes SHALL use smooth framer-motion page transitions. Content SHALL use fade/slide-in animations.
8. **Score ring.** The trust score ring SHALL animate by counting up from 0 to its value.
9. **Loading.** Data-dependent areas SHALL show skeleton loaders while loading.
10. **Toasts.** The app SHALL show toast notifications for success and error outcomes.
11. **Empty states.** Every list SHALL have a friendly empty state with an icon and a one-line hint.
12. **Language.** All copy SHALL be plain, human language with no jargon and no raw JSON shown in the UI.
13. **Shared components.** The system SHALL provide Button, Card, Badge, ScoreRing, FlagCard, Toast, Stepper and Dropzone (see R15).

## R3. Landing page `/` (brief: PAGES 1)

**User story:** As a visitor, I want to understand TrustPath in seconds and pick my role.

Acceptance criteria:
1. The page SHALL show a navy gradient hero with the tagline "Verify before you trust. Both sides."
2. The hero SHALL show the subline "Students and consultants prove who they are, and share only what they choose to."
3. The hero SHALL show two large buttons, "I'm a student" and "I'm a consultant", each leading to `/signup` with the matching role preselected.
4. Below the hero, a 3-step "How it works" section SHALL show Verify, Flag, Handshake, each with an icon and a one-line description.
5. A "Why TrustPath" section SHALL show three cards: "Two-sided trust", "You control your data", "AI that explains itself".
6. The page SHALL have a footer.
7. The page SHALL show the floating Demo button (R9).

## R4. Authentication `/signup` and `/login` (brief: PAGES 2)

**User story:** As a user, I want to create an account or sign in quickly with the right role.

Acceptance criteria:
1. Both pages SHALL show a centered card.
2. `/signup` SHALL show a role picker as two large selectable cards (student, consultant), each with an icon, and SHALL honor a role passed from the landing page.
3. The form SHALL validate inline with zod (name, valid email, password length) and show errors next to the field.
4. Submitting SHALL show a loading button state and an error toast on failure.
5. After signup the user SHALL go to onboarding for their role. After login a user with an unfinished onboarding SHALL go to onboarding, and otherwise to `/dashboard`.
6. `/login` SHALL show the floating Demo button (R9).

## R5. Consultant onboarding (brief: PAGES 3)

**User story:** As a consultant, I want a short guided flow to prove my business is real.

Acceptance criteria:
1. Onboarding SHALL be a multi-step wizard with a progress bar (the Stepper). It SHALL NOT be a single long form.
2. **Step 1, Business details:** business name, license number, office address, website, each validated with zod.
3. **Step 2, Upload license:** a drag-and-drop zone that previews the chosen file (image preview, or file name and size for PDFs) and allows replacing or removing it.
4. **Step 3, Review and submit:** a summary of the entered details and the file, with an edit link per section and a submit button.
5. The wizard SHALL never ask for home address, personal finances or personal social media, and SHALL show a small note on at least the first step saying so.
6. The user SHALL be able to go back and forward without losing entered data.

## R6. Student onboarding (brief: PAGES 3)

**User story:** As a student, I want a short guided flow to verify myself while staying in control of my data.

Acceptance criteria:
1. Onboarding SHALL be a multi-step wizard with a progress bar, not a single long form.
2. **Step 1, About you:** name, country, target countries (multi-select), GPA (validated number in range).
3. **Step 2, Upload transcript:** drag-and-drop with preview, same behavior as R5.3.
4. **Step 3, Privacy:** a consent panel with toggle switches: "Share GPA", "Share target countries", "Share contact details". Each toggle SHALL have a short plain-language explanation.
5. The "Share contact details" control SHALL be locked, labeled "until Verified Handshake", and SHALL NOT release contact details before a handshake (see R13).
6. The user SHALL be able to go back and forward without losing entered data.

## R7. Verification progress screen (brief: PAGES 3)

**User story:** As a user who just submitted, I want to see what is happening and then see my result.

Acceptance criteria:
1. After submit, the app SHALL show a verification progress screen with animated steps in order: "Reading your document", "Checking the registry", "Calculating trust score".
2. Each step SHALL show pending, active and done states.
3. The screen SHALL reflect the real verification call, and SHALL NOT finish before the result is available.
4. Then the screen SHALL reveal the result: the animated score ring, status badge and a "Go to dashboard" button.
5. If the AI call fails, the screen SHALL still complete using the rule-based fallback (R11.7) and SHALL NOT show a raw error.

## R8. Dashboard `/dashboard` (brief: PAGES 4)

**User story:** As a user, I want one place to see my trust status, why, what is flagged, and who I can talk to.

Acceptance criteria:
1. The page SHALL be role-aware and require a signed-in user.
2. A top bar SHALL show the logo, navigation, and a user menu (including sign out).
3. A large animated Trust Score ring (0-100) SHALL be colored by risk, with a status badge: Pending, Verified or Flagged.
4. A "Why this score" card SHALL list reasons as friendly checklist items with a green check, amber warning, or red cross.
5. A Flags panel SHALL list FlagCards. Each has a colored left border, a risk chip, a plain-language reason and a relative time. An empty state SHALL show when there are no flags.
6. Students only: privacy toggles (Share GPA, Share target countries, Share contact details) SHALL save instantly and show a toast on success or failure. The contact toggle follows R6.5.
7. A directory SHALL list the other side (consultants for students, students for consultants) as profile cards with avatar initials, a verified badge, the trust score and a "Message" button linking to `/chat/[userId]`. Cards SHALL show only consented fields (R12).
8. A "Start Handshake" button SHALL be disabled with a clear tooltip until both sides are verified (R13). The button SHALL be tied to the person the user is viewing or chatting with.
9. Loading SHALL use skeletons. The layout SHALL work on mobile.

## R9. Demo mode (brief: DEMO MODE)

**User story:** As a presenter, I want one-click access to prepared accounts so the live pitch never stalls.

Acceptance criteria:
1. The landing page and the login page SHALL show a floating "Demo" button.
2. The button SHALL open a panel with one-click login for four seeded accounts: Genuine Consultant, Fake Consultant, Genuine Student, Suspicious Student.
3. Each entry SHALL show a short plain description of what the account demonstrates.
4. Clicking an entry SHALL sign the user in and go to `/dashboard`, with a loading state and an error toast on failure.
5. The panel SHALL include a "Reset demo data" button that restores the seeded accounts, registry, documents, flags, messages and handshakes to their initial state, with a confirmation, a loading state, and a success or error toast.
6. The seed SHALL create the four accounts and the `mock_registry` rows with sample data. The seeded accounts SHALL produce these outcomes when verified: Genuine Consultant gets Verified with a high score; Fake Consultant gets Flagged with high risk; Genuine Student gets Verified; Suspicious Student gets Flagged with medium or high risk.
7. Demo endpoints SHALL be usable only when demo mode is enabled by configuration, so they cannot be abused outside the demo.

## R10. Chat `/chat/[userId]` (brief: PAGES 5)

**User story:** As a user, I want to message the other side and be warned about risky messages.

Acceptance criteria:
1. The page SHALL use a modern messaging layout: message list with bubbles, composer, and a side panel.
2. A message flagged as risky SHALL show a soft amber (medium) or red (high) warning banner under the bubble with the reason and a small "Why was this flagged?" line.
3. Flags SHALL be visible to BOTH sides of the conversation.
4. The side panel SHALL show the other person's public card: verified badge, trust score, and only the fields they consented to share.
5. New messages SHALL appear without a manual page reload (polling or realtime).
6. Sending SHALL show a pending state and an error toast on failure. An empty conversation SHALL show an empty state.
7. The panel or header SHALL include the "Start Handshake" button with the same rules as R8.8.

## R11. AI verification and flag engine (brief: FUNCTIONALITY)

**User story:** As a user, I want automated checks that are explained in plain words and never break the demo.

### Document verification
1. The server SHALL read the uploaded document image with a vision LLM and extract fields as strict JSON, validated with zod. Invalid JSON SHALL be treated as an extraction failure.
2. **Consultant deterministic checks** SHALL run in plain code: license exists in `mock_registry`; business name matches the registry; license not expired; form data matches the document; tamper signals found or not.
3. **Student deterministic checks** SHALL run in plain code: transcript name matches the profile; transcript GPA matches the profile; duplicate accounts are flagged.
4. The system SHALL compute a trust score 0-100, a risk of `low`/`medium`/`high`, and a list of plain-language reasons, each marked pass, warn or fail.
5. The system SHALL store the result on the profile and the individual problems as flags.
6. Verification SHALL show a loading state in the UI (R7) and a friendly error fallback on failure.
7. **Fallback.** If the LLM call fails, times out, or returns invalid output, the system SHALL fall back to rule-based checks using the submitted form data so the demo never breaks. Fields that need the document SHALL be marked as "could not be read automatically" rather than silently passing. If LLM_API_KEY is missing, the app SHALL run in no-AI mode: rule-based checks on the submitted form data, and the four seeded demo accounts use pre-stored extraction results, so the whole demo works end to end with no key and no cost.

### Chat flag engine
8. The server SHALL scan messages from BOTH sides when they are sent.
9. Rule-based checks SHALL run first and SHALL cover: guarantee claims (for example "100% visa guarantee"), "pay now" pressure, artificial urgency, and requests for passwords or OTP.
10. The LLM SHALL then review messages for anything subtle that the rules did not catch.
11. Every flag SHALL have a risk level and a short plain-language reason.
12. Flags are warnings, never final verdicts. Copy SHALL say so ("This may be risky", not "This is a scam").
13. If the LLM fails, the rule-based result SHALL be used and the message SHALL still be sent.

## R12. Consent (brief: FUNCTIONALITY)

**User story:** As a student, I want to choose exactly what consultants can see.

Acceptance criteria:
1. A consultant SHALL only ever receive the student fields the student allowed (GPA, target countries). Name, country, verified badge and score are the baseline public card.
2. Filtering SHALL be enforced on the server in one shared function used by the directory, chat panel and any profile endpoint. It SHALL NOT be done only in the UI.
3. Contact details SHALL unlock only after a handshake exists between the two users, regardless of the toggle state.
4. Toggle changes SHALL take effect on the next request.

## R13. Handshake (brief: FUNCTIONALITY, PAGES 6)

**User story:** As a verified student or consultant, I want a shareable proof that we verified each other.

Acceptance criteria:
1. A handshake SHALL be allowed only when both users are verified and neither has an unresolved high-risk flag.
2. If blocked, the UI SHALL show the exact reason in plain language (for example "Fake Consultant's license was not found in the registry").
3. Otherwise the server SHALL create a handshake with a unique code, generate a QR for the public verify URL, and redirect to `/handshake/[code]`.
4. Creating a handshake for the same pair SHALL return the existing one.
5. `/handshake/[code]` SHALL show a celebratory success screen with confetti, the QR code, and both names with verified badges. It SHALL be visible only to the two participants.
6. `/verify/[code]` SHALL be a public, mobile-friendly proof page showing both Verified badges, both names, the date, and a "Verified by TrustPath" seal. It SHALL expose no contact details, scores' internals, documents or other private data.
7. An unknown code SHALL show a friendly not-found state on both pages.
8. After a handshake, contact details SHALL unlock per R12.3.

## R14. Data and server access (brief: FUNCTIONALITY)

Acceptance criteria:
1. Roles SHALL be `student` and `consultant`.
2. The database SHALL have tables: `profiles`, `consultant_profiles`, `student_profiles`, `documents`, `flags`, `messages`, `handshakes`, `mock_registry`.
3. Uploaded files SHALL be stored in the private `documents` bucket and never be publicly readable. They SHALL be accessed server-side only.
4. All database and storage access SHALL happen in server routes using the service-role key.
5. Row Level Security is skipped (stated hackathon shortcut). Server routes SHALL still authenticate the caller and check that they may act on the requested resource, because the shortcut removes database-level protection.
6. All route inputs SHALL be validated with zod. File uploads SHALL be limited by type (JPG, PNG, PDF where the vision model supports it) and size.

## R15. Shared components (brief: QUALITY RULES)

Acceptance criteria:
1. The system SHALL provide Button, Card, Badge, ScoreRing, FlagCard, Toast, Stepper and Dropzone before any page is built.
2. Pages SHALL reuse these components rather than redefine styles.
3. Each component SHALL follow R2 (colors, radius, motion, states).

## R16. Quality rules and scope (brief: QUALITY RULES)

Acceptance criteria:
1. **Scope.** The build SHALL include no admin panel, no email notifications and no payments.
2. **AI calls.** Every AI call SHALL have a loading state and a friendly error fallback. If the LLM fails, rule-based checks SHALL take over (R11.7, R11.13).
3. **Finished screens.** Every screen SHALL look finished: no placeholder text, no lorem ipsum, no unstyled default elements.
4. **Build order.** The design system and shared components SHALL be built first, then the pages.
5. **Demo readiness.** The four demo accounts SHALL work end to end after a reset: login, dashboard, chat with flags, handshake (allowed and blocked cases), and the public verify page.
6. **Projector legibility.** Text and contrast SHALL be readable at projector distance (body text at least 16px, status never conveyed by color alone).
7. The app SHALL build without TypeScript or lint errors.

## Open assumptions (stated so they can be corrected)

- Google Gemini (free tier) vision, called through a single adapter file so it can be swapped. LLM_API_KEY is optional.
- Auth uses Supabase email and password. Demo logins use server-issued sessions for the four seeded users.
- Verification thresholds (score bands) are defined in `design.md`, since the brief gives none.

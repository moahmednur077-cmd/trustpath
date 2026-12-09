Build "TrustPath": a two-sided verification platform where students applying 
for foreign scholarships and the consultants who advise them verify each other 
before meeting. Tagline: "Verify before you trust. Both sides."

This is a hackathon product that will be judged live on a projector. The UI must 
look like a polished, modern startup product (think Stripe / Linear / Vercel), 
not a student project. Prioritize visual quality and ease of use equally with 
functionality.

=== TECH ===
Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui, lucide-react icons, 
framer-motion for animation, Supabase (auth, Postgres, private storage bucket 
"documents"), qrcode package, zod. Add .env.example with 
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, 
SUPABASE_SERVICE_ROLE_KEY, LLM_API_KEY. Add a .gitignore excluding 
node_modules and .env.local.

=== DESIGN SYSTEM ===
- Font: Inter (next/font). Large, confident headings, generous whitespace.
- Colors: deep navy (#0B1F4B) primary, white and soft gray (#F6F8FC) backgrounds, 
  one accent blue (#2F6BFF). Status colors: green #16A34A = verified, 
  amber #F59E0B = medium risk, red #DC2626 = high risk. Use soft tinted 
  backgrounds for status chips (e.g. green-50 with green-700 text).
- Cards: rounded-2xl, subtle border, soft shadow, hover lift. 
- Buttons: rounded-xl, clear primary / secondary / ghost variants, 
  loading spinners, disabled states with tooltips explaining why.
- Light mode with a clean navy gradient hero. Fully responsive, mobile friendly.
- Smooth page transitions and fade/slide-in animations with framer-motion. 
  Animated trust score ring (counts up from 0). Skeleton loaders while data 
  loads. Toast notifications for success and error. 
- Friendly empty states with an icon and a one-line hint. 
- Plain, human language everywhere. No jargon, no raw JSON in the UI.

=== PAGES ===
1. Landing page "/": 
   Hero with the tagline, a short subline ("Students and consultants prove who 
   they are, and share only what they choose to."), two big buttons 
   "I'm a student" and "I'm a consultant". Below: a 3-step "How it works" 
   (Verify, Flag, Handshake) with icons, a "Why TrustPath" section with 
   three cards (Two-sided trust, You control your data, AI that explains 
   itself), and a footer. 
2. Auth "/signup" and "/login": 
   Centered card, role picker as two large selectable cards (student / 
   consultant) with icons, clean form, inline validation. 
3. Onboarding as a guided multi-step wizard with a progress bar 
   (never one long form):
   - Consultant: Step 1 Business details (business name, license number, 
     office address, website). Step 2 Upload license (drag-and-drop zone with 
     preview). Step 3 Review and submit. Never ask for home address, 
     personal finances or personal social media, and show a small note saying so.
   - Student: Step 1 About you (name, country, target countries, GPA). 
     Step 2 Upload transcript (drag-and-drop with preview). 
     Step 3 Privacy: consent panel with toggle switches, each with a short 
     explanation (Share GPA, Share target countries, Share contact details). 
     Contact is locked "until Verified Handshake". 
   After submit, show a verification progress screen with animated steps: 
   "Reading your document", "Checking the registry", "Calculating trust score", 
   then reveal the result.
4. Dashboard "/dashboard" (role-aware):
   - Top bar with logo, nav, user menu.
   - Large animated Trust Score ring (0 to 100, colored by risk) with a status 
     badge (Pending / Verified / Flagged).
   - "Why this score" card listing reasons as friendly checklist items 
     (green check, amber warning, red cross).
   - Flags panel: cards with a colored left border, risk chip, plain-language 
     reason, and time. 
   - Student only: privacy toggles that save instantly with a toast.
   - Directory list of the other side (consultants for students, students for 
     consultants) as profile cards with avatar initials, verified badge, trust 
     score and a "Message" button.
   - "Start Handshake" button, disabled with a clear tooltip until both sides 
     are verified.
5. Chat "/chat/[userId]": 
   Modern messaging layout with bubbles. Risky messages get a soft amber or red 
   warning banner under the bubble with the reason and a small "Why was this 
   flagged?" line. Flags are visible to BOTH sides. A side panel shows the 
   other person's public card (verified badge, trust score and only the fields 
   they consented to share).
6. Handshake: "/handshake/[code]" shows a celebratory success screen with 
   confetti, the QR code and both names with verified badges. 
   "/verify/[code]" is a public, mobile-friendly proof page with both 
   Verified badges, both names, the date, and a "Verified by TrustPath" seal.

=== DEMO MODE (important for the live pitch) ===
Add a floating "Demo" button on the landing page and login page that opens a 
panel with one-click login for four seeded accounts: 
Genuine Consultant, Fake Consultant, Genuine Student, Suspicious Student. 
Seed these accounts and a mock_registry table with sample data. Add a 
"Reset demo data" button.

=== FUNCTIONALITY ===
Roles: student and consultant.
Database tables: profiles, consultant_profiles, student_profiles, documents, 
flags, messages, handshakes, mock_registry.

AI verification: read the uploaded document image with a vision LLM and extract 
fields as strict JSON (validated with zod). Then run deterministic checks in 
plain code: license exists in mock_registry, business name matches, not expired, 
form data matches document, tamper signals found. Compute a trust score 0-100 
and a risk of low / medium / high with a list of plain-language reasons. 
Student: transcript name and GPA must match the profile, and flag duplicate 
accounts.

AI flag engine: scan chat messages from BOTH sides. Rule-based checks first 
(guarantee claims like "100% visa guarantee", "pay now" pressure, artificial 
urgency, requests for passwords or OTP), then the LLM for anything subtle. 
Every flag has a risk level and a short reason. Flags are warnings, never 
final verdicts.

Consent: a consultant only ever sees the student fields the student allowed. 
Contact details unlock only after a handshake.

Handshake: allowed only when both are verified and neither has an unresolved 
high-risk flag. If blocked, show the exact reason. Otherwise create a unique 
code, a QR and the public verify page.

Hackathon shortcut: do database access in server routes with the service-role 
key. Skip Row Level Security.

=== QUALITY RULES ===
- Keep scope exactly as above. No admin panel, no email notifications, 
  no payments.
- Every AI call has a loading state and a friendly error fallback. If the LLM 
  fails, fall back to the rule-based checks so the demo never breaks.
- Every screen must look finished: no placeholder text, no lorem ipsum, 
  no unstyled default elements.
- Build the design system and shared components (Button, Card, Badge, 
  ScoreRing, FlagCard, Toast, Stepper, Dropzone) first, then the pages.

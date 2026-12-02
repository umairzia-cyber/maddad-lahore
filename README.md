# Madadgaar Lahore (Maddadgaar)

> **Lahore-only open-bid marketplace for independent local services.**  
> 10 local service categories across 20 Lahore neighbourhoods.

---

## 1. Product Overview

Madadgaar Lahore is an open-bid marketplace web application designed specifically for Lahore, Pakistan. It connects customers who need household repairs, appliances servicing, carpentry, painting, tuition, home salon, or domestic help with independent local providers.

### Key Philosophy & Boundaries
- **Marketplace, Not an Employer:** Workers are independent tradespeople who register, pick their service categories and Lahore service areas, and decide whether to bid. Customers post jobs, compare bids, and choose whom to hire. The platform never employs, assigns, or dispatches workers.
- **Zero Platform Funds:** The platform holds **no** customer or worker funds, offers no escrow, wallets, or payment processing, and charges no commissions in this pilot. Payment is arranged directly between customer and worker (cash or direct Raast/bank transfer).
- **Location Privacy & Sealed Bids:** Prospective bidders see **only** the coarse neighbourhood (e.g., *Gulberg*, *Johar Town*, *DHA Phase 5*) and total bid count—never competitor quote amounts. The exact house address, contact notes, and mutual phone numbers are revealed **only** to the customer and the single selected worker after a bid is accepted.
- **Manual Identity Review (No NADRA):** The platform explicitly disclaims any NADRA verification. Worker identity verification is a visual document review performed by human moderators. An "ID reviewed" badge is awarded without ever storing raw CNIC numbers or exposing ID photos publicly.
- **Bilingual English & Urdu UI:** Includes an English/Urdu locale toggle (`I18nContext`), Nastaliq & Naskh typography stacks, RTL layout support, and Urdu/Roman-Urdu smart category detection (`src/lib/smartCategory.ts`).
- **Pakistan-Specific Localization:**
  - Currency: Integer whole **PKR** (e.g. `Rs 1,500`), matching Pakistani trades quotation practices without floating-point errors.
  - Timezone: **Asia/Karachi** (UTC+5).
  - Phone format: E.164 normalization for Pakistani mobile numbers (`+923001234567`) plus phone-number redaction in public text/chat.

---

## 2. Technical Stack

- **Framework:** Next.js 14 (App Router) with TypeScript 5.6 and Zod validation.
- **Design System & Typography:** Daylight-first **"Lahore Daylight Craft"** theme (`src/app/globals.css`) with opt-in Dark Mode (`ThemeToggle` + cookie persistence), self-hosted `Inter` and `IBM Plex Sans Arabic` via `next/font/google`, W3C Bidi-compliant RTL phone/number inputs, WCAG AA contrast across all pages, and a persistent global mobile bottom navigation bar (`MobileBottomNav`).
- **Real-Time & Discovery APIs:**
  - `GET /api/events` — Authenticated Server-Sent Events (SSE) stream pushing live unread notification counts and active job-room deltas (new quotes, private chat messages, booking status changes).
  - `GET /api/jobs` — Server-side filtered and paginated public Lahore job discovery API.
  - `GET /api/jobs/[id]/state` — Role-scoped live state snapshot for active job rooms.
- **Database:** PostgreSQL 16 with **PostGIS** (`geography(Point,4326)`) and `pgcrypto`, accessed via parameterised raw SQL (`pg`) in `src/lib/db.ts`.
  - Includes bulk CTE worker matching (`src/lib/matching.ts`), composite/partial/GIN indexes and Lahore labour benchmarks (`migrations/0004_scale_and_ux.sql`), and an optional `REQUIRE_POSTGRES=true` fail-closed production guard.
  - Includes an automatic in-memory fallback (`src/lib/store.ts`) for local development/testing when PostgreSQL is not running.
  - Optional Supabase REST & Storage integration (`src/lib/supabase.ts`, see [docs/SUPABASE.md](docs/SUPABASE.md)) for signup telemetry and cloud photo storage.
- **File Storage:** Private, access-controlled local storage (`src/lib/storage.ts`, authenticated via `src/app/files/[...path]/route.ts`) with magic-byte MIME sniffing and client-side EXIF/GPS stripping, plus optional Supabase Storage upload for public job photos.
- **Authentication:** Passwordless phone sign-in with HMAC-SHA256-hashed 6-digit OTP, timing-safe comparisons, brute-force rate-limiting, HttpOnly session cookies, and resilient timeout-bounded OTP delivery with automatic WhatsApp Cloud → Twilio SMS failover (`src/lib/otp/provider.ts`).
- **CI & Maintenance:** GitHub Actions workflow (`.github/workflows/ci.yml`) running typecheck, lint, unit/adversarial tests, production build, and live PostGIS migration/seed verification; automated maintenance runner (`scripts/maintenance.ts` or `/api/cron/maintenance`).

---

## 3. Core Workflows

### 3.1 Customer
1. Sign in with mobile number via 6-digit OTP (WhatsApp or SMS).
2. Post a job: select from 10 service categories (Plumbing, Electrical, Home Repairs, AC & Appliances, Carpentry, Painting, Education & Tuition, Jobs & Local Staff, Home Salon & Beauty, Home Care & Maids), neighbourhood in Lahore, private address details, optional landmark, preferred timing or ASAP, optional budget, and optional photos.
3. Review draft in the private preview screen (`/jobs/[id]/preview`) or publish directly from the multi-step wizard.
4. Compare incoming sealed bids side-by-side: price in PKR, timing window, worker bio, experience, verified completed jobs count, star ratings, and ID badge.
5. Accept one bid: atomically rejects competing bids, creates a booking, and reveals mutual contact details and exact address.
6. Share the 4-digit completion code once work is finished (or confirm directly from the dashboard), or cancel/report a dispute if needed, and submit a post-completion review.

### 3.2 Worker
1. Set up worker profile: trades offered, Lahore service areas, years of experience, bio, and work photos.
2. Toggle "Accepting bids" availability.
3. Optionally submit CNIC front and back photos for manual moderator review.
4. Browse eligible open jobs matching selected trades and service radius (with approximate area only).
5. Submit, update, or withdraw sealed bids (labour offer in PKR, arrival window, message, inclusions/exclusions) and message the customer via in-app chat.
6. When selected: access customer exact address and phone, mark arrival/start, request completion (with optional 4-digit customer code, max 3 tries), and review the customer after completion.

### 3.3 Admin & Moderator
1. Review reported jobs, users, bids, reviews, and disputed bookings.
2. Add internal notes and record reasoned, auditable moderation actions (dismiss report, warn, suspend 1–90 days, ban, reinstate, hide job/review).
3. Review submitted identity documents in private storage with logged access.
4. Manually trigger radius expansion for jobs with low bid counts.
5. Configure live marketplace parameters (`identity_policy`: `open` | `pending_ok` | `verified_only`, base radius, max radius, low-bid threshold, expiry days).

---

## 4. Setup & Running Locally

### Prerequisites
- Node.js 20.6+ and npm
- Docker and Docker Compose (for local PostGIS database, optional if using in-memory dev fallback)

### Step 1: Install dependencies
```bash
cd SU_LIST
npm install
```

### Step 2: Configure environment
Copy the example environment configuration:
```bash
cp .env.example .env
```
Key variables in `.env` / `.env.local`:
- `DATABASE_URL`: PostgreSQL connection string (e.g. `postgres://kaam:kaam@localhost:5432/kaam_lahore`).
- `SESSION_SECRET`: 32+ character random secret (required in production).
- `ENABLE_DEV_OTP="true"`: displays the 6-digit OTP code on the login screen in non-production environments (automatically disabled when `NODE_ENV=production`).
- `ENABLE_DEMO_ACCOUNTS="true"`: enables 1-click pilot personas in development (automatically disabled when `NODE_ENV=production`).
- `ADMIN_PHONES="+923001234567"`: comma-separated E.164 admin phone numbers (demo phone numbers are stripped automatically in production).
- `ENABLE_IDENTITY_UPLOAD="true"`: allows private CNIC uploads.
- `WHATSAPP_API_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` (or `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`): production OTP delivery credentials.

### Step 3: Start the local PostGIS database
```bash
docker compose up -d
```
This starts PostgreSQL 16 with PostGIS on `localhost:5432`.

### Step 4: Run database migrations & seed reference data
```bash
# Apply versioned SQL migrations (0001_init.sql .. 0004_scale_and_ux.sql)
npm run migrate

# Seed Lahore categories (1-10) and 20 major neighbourhoods
npm run seed
```

*(Optional)* To seed fictional demo accounts and jobs labeled `[DEMO]`, set `SEED_DEMO="true"`, `DEMO_CUSTOMER_PHONE="+923000000001"`, and `DEMO_WORKER_PHONE="+923000000002"` in `.env` before running `npm run seed`.

### Step 5: Start the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 5. Running Tests, Typecheck & Maintenance

```bash
# Run unit, acceptance, security safeguard, and regression tests
npm test

# TypeScript typecheck
npx tsc --noEmit

# Lint
npm run lint

# Production build
npm run build

# Run periodic marketplace maintenance (expires jobs, widens low-bid radius, purges old ID docs)
npm run maintenance
```

---

## 6. Integrations & Production Readiness

| Integration / Service | Status | Notes |
| :--- | :--- | :--- |
| **Phone OTP Gateway** | Implemented (`src/lib/otp/provider.ts`) | Supports Meta WhatsApp Cloud API and Twilio SMS when configured; dev simulation in non-production; fails closed in production if unconfigured. |
| **Database** | PostgreSQL 16 + PostGIS (`pg`) | Raw SQL migrations in `migrations/`. Falls back to in-memory `DomainStore` in development if Postgres is unavailable. |
| **Private Document Storage** | Local Disk (mode `0600`) | Authenticated via `/files/[...path]`. For multi-instance production deployments, migrate to private S3/GCS with SSE and signed URLs. |
| **Supabase (Optional)** | Optional REST & Storage (`src/lib/supabase.ts`) | Used for signup logging and optional public photo storage when `NEXT_PUBLIC_SUPABASE_URL` and keys are set. |
| **Notifications** | In-App + Real-time SSE + Opt-in WhatsApp | In-app notifications persisted in DB/store (`src/lib/notify.ts`), pushed live via SSE (`/api/events`), with opt-in WhatsApp Cloud alerts when configured. |
| **NADRA Verification** | **Intentionally omitted** | The platform does **not** simulate or claim NADRA integration. |

---

## 7. Assumptions & Safety Guardrails

1. **Lahore Pilot Only:** Only the city of Lahore is marked `active: true` in reference data. The database schema permits multi-city scaling (`cities` table), while other cities remain suppressed.
2. **10 Active Categories:** Pre-seeded with canonical IDs 1–10 (`plumbing`, `electrical`, `home-repairs`, `appliances`, `carpentry`, `painting`, `education`, `jobs-work`, `beauty-salon`, `home-care`), aligned across SQL migrations, `db.ts`, `store.ts`, and `smartCategory.ts`.
3. **Integer PKR:** All monetary values are integer whole rupees.
4. **Anti-Retaliation Reviews:** Reviews remain hidden until either both parties submit their review or 7 days elapse from booking completion.
5. **Zero Passwords:** No user passwords are stored or required. Accounts authenticate via verified phone numbers and HMAC-signed session tokens.

# LokaJob — Tech Job & Salary Analytics Dashboard
### Production Architecture & Implementation Blueprint

**Domain:** lokajob.dev
**Version:** 1.0
**Owner:** Product / Engineering
**Status:** Ready for sprint planning

---

## 0. Executive Summary

LokaJob is a gated analytics product: a public "teaser" landing page converts visitors into authenticated users, who then unlock a full Bento-grid dashboard for exploring international tech salary data. The core product bet is that **restricting insight behind login** (not behind a paywall) maximizes signups while the dashboard's real-time, filterable charts drive retention.

This document is the single source of truth for architecture, data model, component design, and delivery sequencing. Every section below is written to be handed directly to an engineer with no additional context required.

---

## 1. Architecture & Tech Stack Setup

### 1.1 Stack Summary

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js 14+ (App Router) | React Server Components by default; Client Components only where interactivity requires it |
| Language | TypeScript (strict mode) | `strict: true`, `noUncheckedIndexedAccess: true` |
| Styling | Tailwind CSS 3.4+ | JIT mode, custom design tokens via `tailwind.config.ts` |
| Animation | Framer Motion | Modal transitions, chart mount/update animations, scroll reveals |
| Component Core | Shadcn UI (Radix primitives) + Lucide Icons | Copy-in components, not a package dependency — fully themeable |
| Charts | Tremor CSS (dashboard cards) + Recharts (custom curves) | Tremor for bento-grid speed, Recharts where Tremor's API is too rigid (e.g. correlation curve) |
| Database | Supabase Postgres | Managed Postgres + Row Level Security (RLS) |
| ORM | Prisma | Type-safe queries, migrations; Supabase client used only for Auth + Realtime |
| Auth | Supabase Auth | GitHub OAuth, Google OAuth, Magic Link |
| Hosting | Vercel | Edge network, preview deployments per PR |
| Data fetching | Server Actions + React Server Components | Client-side SWR only for the live counter / realtime widgets |

### 1.2 Why this combination

- **Prisma + Supabase together, not either/or**: Prisma handles typed schema/migrations/query building against the Postgres connection string; the Supabase JS client is used exclusively for `auth` and optional `realtime` subscriptions (e.g. live user counter). This avoids fighting Supabase's PostgREST layer for complex filtered aggregate queries, which Prisma expresses far more cleanly.
- **App Router + Server Components**: The dashboard's initial filtered data load happens server-side (fast, SEO-irrelevant but TTFB-relevant), while filter interactions become client-driven Server Actions calls, avoiding a heavy client-side data-fetching library.
- **Tremor + Recharts hybrid**: Tremor ships pre-styled, accessible chart primitives that match a dashboard aesthetic out of the box (bar, donut). Recharts is used only for the Experience-vs-Salary correlation curve, which needs a custom gradient-stroke `AreaChart`/`LineChart` combination Tremor doesn't expose cleanly.

### 1.3 Repository Structure

```
lokajob/
├── app/
│   ├── (marketing)/
│   │   ├── page.tsx                 # Public landing page
│   │   └── layout.tsx
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── auth/callback/route.ts   # Supabase OAuth callback handler
│   ├── (dashboard)/
│   │   ├── layout.tsx               # Authenticated shell (sidebar/topbar)
│   │   ├── dashboard/page.tsx       # Main bento grid
│   │   └── dashboard/loading.tsx
│   ├── api/
│   │   └── jobs/route.ts            # Optional REST fallback for external consumers
│   ├── layout.tsx                   # Root layout, font loading, providers
│   └── globals.css
├── components/
│   ├── ui/                          # Shadcn primitives (button, dialog, input, badge…)
│   ├── landing/
│   │   ├── hero.tsx
│   │   ├── live-counter-widget.tsx
│   │   ├── teaser-chart.tsx
│   │   └── login-gate-modal.tsx
│   ├── dashboard/
│   │   ├── filter-bar.tsx
│   │   ├── bento-grid.tsx
│   │   ├── salary-distribution-card.tsx
│   │   ├── remote-onsite-donut-card.tsx
│   │   ├── experience-salary-curve-card.tsx
│   │   └── recent-postings-table.tsx
│   └── shared/
│       ├── glass-card.tsx           # Base glassmorphism wrapper
│       └── navbar.tsx
├── lib/
│   ├── supabase/
│   │   ├── client.ts                # Browser client
│   │   ├── server.ts                # Server client (cookies-based)
│   │   └── middleware.ts
│   ├── prisma.ts                    # Prisma client singleton
│   ├── actions/
│   │   ├── jobs.ts                  # Server Actions: getFilteredJobs, getAggregates
│   │   └── stats.ts                 # getLiveUserCount
│   └── utils.ts
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── middleware.ts                    # Route protection (redirect unauth → landing)
├── tailwind.config.ts
└── plan.md
```

### 1.4 Environment Variables

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server-only, never exposed to client
DATABASE_URL=                     # Prisma → Supabase connection pooler (port 6543)
DIRECT_URL=                       # Prisma migrations → direct connection (port 5432)
```

### 1.5 Route Protection Strategy

`middleware.ts` intercepts requests to `/dashboard/*`. It reads the Supabase session cookie via `@supabase/ssr`; if no valid session exists, it redirects to `/` with a `?gate=true` query param, which the landing page reads to auto-open the Login Gate Modal (see §4, Phase 1) rather than showing a generic 404 or blank page.

---

## 2. Database Schema & Seeding Plan

### 2.1 Entity Overview

Two core tables. `users` is largely a passive mirror of Supabase's built-in `auth.users` (extended via a public `profiles` table, the standard Supabase pattern), and `jobs` holds the salary dataset that powers every chart.

```
auth.users (Supabase-managed, not touched directly)
        │ 1:1
        ▼
public.profiles ──────────────< (no direct FK to jobs; jobs is a global dataset)
public.jobs
```

### 2.2 Prisma Schema (`prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

/// Mirrors auth.users — populated via a Postgres trigger on signup.
model Profile {
  id          String   @id @db.Uuid          // matches auth.users.id
  email       String   @unique
  fullName    String?  @map("full_name")
  avatarUrl   String?  @map("avatar_url")
  provider    String?                        // "github" | "google" | "email"
  createdAt   DateTime @default(now()) @map("created_at")

  @@map("profiles")
}

model Job {
  id             String   @id @default(uuid()) @db.Uuid
  jobTitle       String   @map("job_title")
  companyName    String   @map("company_name")
  techStack      String[] @map("tech_stack")   // e.g. ["React", "Node.js", "PostgreSQL"]
  country        String
  countryCode    String   @map("country_code") // ISO-2, for map/flag rendering
  experienceLevel ExperienceLevel @map("experience_level")
  employmentType EmploymentType  @map("employment_type")
  remoteType     RemoteType      @map("remote_type")
  salaryUsd      Int      @map("salary_usd")   // normalized to USD for cross-country comparison
  currency       String   @default("USD")
  postedAt       DateTime @map("posted_at")
  createdAt      DateTime @default(now()) @map("created_at")

  @@index([techStack])
  @@index([country])
  @@index([experienceLevel])
  @@index([remoteType])
  @@index([salaryUsd])
  @@map("jobs")
}

enum ExperienceLevel {
  ENTRY
  MID
  SENIOR
  LEAD
  EXECUTIVE
}

enum EmploymentType {
  FULL_TIME
  PART_TIME
  CONTRACT
  FREELANCE
}

enum RemoteType {
  REMOTE
  HYBRID
  ONSITE
}
```

**Design decisions:**
- `techStack` is a native Postgres `text[]` (not a join table) — the dataset is read-heavy and filter-heavy, not write-heavy, so a GIN-indexable array outperforms a many-to-many join for this query pattern at 2,000–50,000 rows.
- `salaryUsd` is always normalized to USD at seed/ingestion time; the raw `currency` + original amount can be added later if localized display is needed, but every chart aggregates on the normalized column so comparisons stay valid across countries.
- `Profile` intentionally has **no foreign key relation** to `Job` — jobs is a global, shared analytics dataset, not user-owned data. This keeps RLS simple: `jobs` is public-read for authenticated users only, `profiles` is row-owned.

### 2.3 Row Level Security (Supabase)

```sql
-- profiles: users can only read/update their own row
alter table profiles enable row level security;
create policy "Users can view own profile" on profiles
  for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles
  for update using (auth.uid() = id);

-- jobs: readable by any authenticated user, writable by no one via the client
alter table jobs enable row level security;
create policy "Authenticated users can read jobs" on jobs
  for select using (auth.role() = 'authenticated');

-- Trigger: auto-insert into profiles on new auth.users row
create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, provider)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url',
    new.raw_app_meta_data->>'provider'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

> The **live counter widget** on the landing page reads `count(*) from profiles` — this is intentionally public-readable (add a narrow `select count` policy or expose via a Postgres `security definer` RPC function) so unauthenticated visitors can see the number without a full table read.

### 2.4 Seeding Plan (`prisma/seed.ts`)

**Goal:** 2,000+ realistic, internally-consistent international tech salary records, generated locally — no external API dependency at build/deploy time.

**Strategy:**
1. Define fixed pools for realism: job titles (weighted toward common roles — Frontend, Backend, Full-Stack, Data, DevOps, Mobile, ML), a curated tech-stack matrix mapped per role (a Backend job should not roll "Figma" as its primary stack), a country list with realistic **cost-of-living-adjusted salary bands** (e.g. US/CH/UK bands sit higher than IN/PH/VN bands), and a company-name generator (`{adjective}{noun} {suffix}` pattern, e.g. "Nimbus Cloud Labs", to avoid using real company names).
2. Use `@faker-js/faker` for names/dates/UUID-adjacent randomness layered on top of the curated pools above — pure faker output alone is too random to look like a coherent job market (it wouldn't correlate seniority with salary, which the correlation chart depends on).
3. Enforce **statistical correlation**, not pure randomness: salary is computed as `baseBandForCountry × experienceMultiplier × techStackPremium × randomJitter(0.9–1.15)`. This ensures the Phase 3 "Experience vs Salary" correlation chart actually shows a real upward curve instead of noise.
4. Batch-insert via `prisma.job.createMany()` in chunks of 500 for performance.

```ts
// prisma/seed.ts (structure)
import { PrismaClient, ExperienceLevel, EmploymentType, RemoteType } from '@prisma/client'
import { faker } from '@faker-js/faker'

const prisma = new PrismaClient()

const COUNTRIES = [
  { name: 'United States', code: 'US', baseBand: 130_000 },
  { name: 'Switzerland',   code: 'CH', baseBand: 120_000 },
  { name: 'United Kingdom',code: 'GB', baseBand: 85_000  },
  { name: 'Germany',       code: 'DE', baseBand: 78_000  },
  { name: 'Canada',        code: 'CA', baseBand: 90_000  },
  { name: 'Singapore',     code: 'SG', baseBand: 82_000  },
  { name: 'Indonesia',     code: 'ID', baseBand: 24_000  },
  { name: 'India',         code: 'IN', baseBand: 22_000  },
  { name: 'Philippines',   code: 'PH', baseBand: 20_000  },
  { name: 'Poland',        code: 'PL', baseBand: 48_000  },
  // ...extend to ~20 countries for chart variety
]

const ROLE_STACK_MAP: Record<string, string[]> = {
  'Frontend Engineer': ['React', 'TypeScript', 'Next.js', 'Tailwind CSS'],
  'Backend Engineer':  ['Node.js', 'PostgreSQL', 'Go', 'Docker'],
  'Full-Stack Engineer': ['React', 'Node.js', 'PostgreSQL', 'AWS'],
  'Data Engineer':     ['Python', 'Spark', 'Airflow', 'Snowflake'],
  'ML Engineer':       ['Python', 'PyTorch', 'Kubernetes', 'GCP'],
  'DevOps Engineer':   ['Terraform', 'AWS', 'Kubernetes', 'CI/CD'],
  'Mobile Engineer':   ['Swift', 'Kotlin', 'React Native'],
}

const EXPERIENCE_MULTIPLIER: Record<ExperienceLevel, number> = {
  ENTRY: 0.55, MID: 0.85, SENIOR: 1.15, LEAD: 1.45, EXECUTIVE: 1.9,
}

function randomJitter(min = 0.9, max = 1.15) {
  return min + Math.random() * (max - min)
}

async function main() {
  const TOTAL_RECORDS = 2200
  const BATCH_SIZE = 500
  const roles = Object.keys(ROLE_STACK_MAP)

  for (let batchStart = 0; batchStart < TOTAL_RECORDS; batchStart += BATCH_SIZE) {
    const batch = Array.from({ length: Math.min(BATCH_SIZE, TOTAL_RECORDS - batchStart) }).map(() => {
      const country = faker.helpers.arrayElement(COUNTRIES)
      const role = faker.helpers.arrayElement(roles)
      const experience = faker.helpers.arrayElement(Object.keys(EXPERIENCE_MULTIPLIER)) as ExperienceLevel
      const salary = Math.round(
        country.baseBand * EXPERIENCE_MULTIPLIER[experience] * randomJitter()
      )

      return {
        jobTitle: role,
        companyName: `${faker.company.buzzAdjective()} ${faker.company.buzzNoun()} ${faker.helpers.arrayElement(['Labs', 'Systems', 'Technologies', 'Inc.'])}`,
        techStack: ROLE_STACK_MAP[role],
        country: country.name,
        countryCode: country.code,
        experienceLevel: experience,
        employmentType: faker.helpers.arrayElement(Object.values(EmploymentType)),
        remoteType: faker.helpers.arrayElement(Object.values(RemoteType)),
        salaryUsd: salary,
        postedAt: faker.date.recent({ days: 120 }),
      }
    })

    await prisma.job.createMany({ data: batch })
    console.log(`Seeded ${batchStart + batch.length}/${TOTAL_RECORDS}`)
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => await prisma.$disconnect())
```

Run via: `npx prisma db seed` (configured in `package.json` → `"prisma": { "seed": "ts-node prisma/seed.ts" }`).

---

## 3. UI Component Breakdown

### 3.1 Design Tokens (`tailwind.config.ts` extension)

| Token | Value | Usage |
|---|---|---|
| `bg-base` | `#0B0F19` | Root page background |
| `bg-surface` | `#0F1420` | Elevated section backgrounds |
| `glass-bg` | `rgba(255,255,255,0.05)` | Card fill (`bg-white/5`) |
| `glass-border` | `rgba(255,255,255,0.10)` | Card border (`border-white/10`) |
| `accent-violet` | `#A78BFA` | Primary accent, CTAs, active states |
| `accent-emerald` | `#6EE7B7` | Salary-positive highlights, upward trends |
| `accent-cyan` | `#67E8F9` | Secondary data series, links |
| `text-primary` | `#F1F5F9` | Headings, primary copy |
| `text-muted` | `#94A3B8` | Captions, labels, secondary copy |

Gradient utility (used sparingly, on the signature hero element and salary-positive chart fills only — not globally): `bg-gradient-to-br from-violet-400/20 via-transparent to-emerald-400/10`.

**Typography:** Display face `Geist` (or `Inter Tight`) at semi-bold/bold for headings; body face `Inter` at regular/medium; tabular figures (`font-variant-numeric: tabular-nums`) enforced on every salary number so columns/charts don't jitter on data updates.

### 3.2 Base Glass Card Primitive (`components/shared/glass-card.tsx`)

```tsx
// Reusable wrapper — every dashboard card and the login modal extend this.
<div className="
  rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md
  shadow-xl shadow-black/20
  p-5 sm:p-6 lg:p-8
  transition-all duration-300
  hover:border-white/20 hover:shadow-violet-500/10
">
  {children}
</div>
```

### 3.3 Component Table — Responsive Class Recommendations

| Component | Mobile (`base`) | Tablet (`sm:` / `md:`) | Laptop/Desktop (`lg:` / `xl:`) |
|---|---|---|---|
| **Navbar** | `flex justify-between items-center px-4 py-3`, logo only + hamburger for CTA | `sm:px-6` | `lg:px-10 lg:py-4`, full nav links + "Sign In" button visible inline |
| **Hero Section** | `flex flex-col text-center px-4 py-16 gap-6` | `sm:py-20 sm:text-left` | `lg:flex-row lg:items-center lg:py-28 lg:gap-12`, headline left / teaser chart right |
| **Live Counter Widget** | `w-full` glass-card, stacked below hero copy | `sm:w-auto sm:inline-flex` | `lg:absolute lg:-bottom-6 lg:right-8` floating over hero visual |
| **Teaser Area Chart** | `h-[220px] w-full` | `sm:h-[280px]` | `lg:h-[380px]` full glass-card width |
| **Gated Search Bar** | `w-full px-4`, full-width input, icon button beneath | `sm:flex sm:items-center sm:gap-2` | `lg:max-w-2xl lg:mx-auto` centered, inline icon button |
| **Login Gate Modal** | `fixed inset-0 flex items-end sm:items-center`, bottom-sheet style on mobile | `sm:rounded-2xl sm:max-w-md sm:mx-auto` | `lg:max-w-md` centered modal, unchanged from tablet |
| **Dashboard Shell** | `flex flex-col`, filter bar and grid stacked, sidebar collapses to bottom nav or drawer | `md:grid md:grid-cols-[auto_1fr]` sidebar appears | `lg:grid-cols-[260px_1fr]` fixed sidebar + fluid content |
| **Filter Bar** | `flex flex-col gap-3 overflow-x-auto`, filters as horizontally scrollable chips | `sm:flex-row sm:flex-wrap sm:gap-4` | `lg:flex-row lg:flex-nowrap lg:items-center` single row, multiselects as dropdowns |
| **Bento Grid** | `grid grid-cols-1 gap-4 px-4` | `sm:grid-cols-2 sm:gap-5 sm:px-6` | `lg:grid-cols-3 lg:gap-6 lg:px-8`, Card 4 (table) spans `lg:col-span-3` |
| **Card 1 — Salary Distribution (Bar)** | `col-span-1`, `h-[240px]` | — | `lg:col-span-1 lg:h-[300px]` |
| **Card 2 — Remote/On-site (Donut)** | `col-span-1`, `h-[240px]` | — | `lg:col-span-1 lg:h-[300px]` |
| **Card 3 — Experience/Salary (Line)** | `col-span-1`, `h-[240px]` | `sm:col-span-2` | `lg:col-span-1 lg:h-[300px]` |
| **Card 4 — Recent Postings Table** | `col-span-1 overflow-x-auto`, horizontally scrollable rows, condensed columns (title + salary only, rest in expandable row) | `sm:col-span-2` | `lg:col-span-3`, full columns visible, sticky header, `pagination` footer `flex justify-between items-center` |

### 3.4 Motion Specification (Framer Motion)

| Interaction | Animation |
|---|---|
| Login Gate Modal open | Backdrop `opacity: 0 → 1` (200ms) + modal `scale: 0.95, y: 12, opacity: 0 → scale: 1, y: 0, opacity: 1` (spring, `stiffness: 300, damping: 30`) |
| Chart data update on filter change | Exit old dataset `opacity: 1 → 0` (150ms) → mount new dataset `opacity: 0 → 1, y: 8 → 0` (250ms), staggered 40ms per bento card so the grid doesn't flash all at once |
| Bento card hover | `border-white/10 → border-white/20` + subtle `shadow` glow via CSS transition, **not** Framer (avoid JS-driven hover for cheap effects) |
| Landing hero on load | Staggered children reveal: headline → subcopy → search bar → live counter, `staggerChildren: 0.12` |
| Number counter (live user count) | Animate via `useMotionValue` + `animate()` counting up on mount/on interval refresh, not a re-render per tick |

### 3.5 Accessibility & Quality Floor

- All interactive elements keyboard-reachable; visible focus ring using `focus-visible:ring-2 focus-visible:ring-violet-400/60` (never removed with `outline-none` alone).
- Respect `prefers-reduced-motion`: wrap Framer Motion variants with a check that collapses transitions to opacity-only.
- Charts include an accessible data-table fallback or `aria-label` summarizing the trend, since canvas/SVG charts are not screen-reader-native.
- Color is never the only signal — Remote/On-site donut segments carry text labels + icons, not color alone.

---

## 4. Step-by-Step Development Phases

### Phase 1 — Foundation, Design System & Public Landing Page
**Goal:** Ship a fully static, responsive, animated landing page with the gated search interaction — no auth or real data required yet (mock the counter).

1. `npx create-next-app@latest lokajob --typescript --tailwind --app`
2. Install deps: `framer-motion`, `lucide-react`, `@radix-ui/*` (via `shadcn` CLI: `npx shadcn@latest init`), `recharts`, `@tremor/react` (or Tremor CSS classes if avoiding the React package).
3. Configure `tailwind.config.ts` with the design tokens from §3.1.
4. Build `GlassCard` primitive and `Navbar`.
5. Build Hero section with staggered Framer Motion reveal.
6. Build the Teaser Area Chart with **static mock data** (top 5 roles, hardcoded array) — this gets swapped for a live query in Phase 3.
7. Build the Live Counter Widget with a hardcoded number and count-up animation — swapped for a real Supabase count in Phase 2/3.
8. Build the Gated Search Gate: input + button, `onFocus`/`onClick` opens `LoginGateModal` (Framer Motion `AnimatePresence`).
9. Full responsive QA pass at 375px, 768px, 1024px, 1440px.

**Exit criteria:** Landing page is pixel-solid on mobile and desktop, modal opens/closes smoothly, zero backend dependency.

### Phase 2 — Authentication & Route Protection
**Goal:** Real login works end-to-end; unauthenticated users cannot reach `/dashboard`.

1. Create Supabase project; enable GitHub and Google OAuth providers in Supabase dashboard (register OAuth apps, set redirect URLs).
2. Install `@supabase/ssr` and `@supabase/supabase-js`.
3. Implement `lib/supabase/client.ts` (browser) and `lib/supabase/server.ts` (server, cookie-based).
4. Build `app/(auth)/auth/callback/route.ts` to exchange the OAuth code for a session.
5. Wire the `LoginGateModal` buttons to `supabase.auth.signInWithOAuth({ provider: 'github' | 'google' })`; add Magic Link as a third option (`signInWithOtp`).
6. Implement `middleware.ts` to protect `/dashboard/*`, redirecting to `/?gate=true`.
7. Run the `handle_new_user` SQL trigger (§2.3) in Supabase SQL editor so `profiles` populates automatically.
8. Add a session-aware Navbar state: show avatar/dropdown (with Sign Out) when authenticated, "Sign In" CTA when not.

**Exit criteria:** A user can sign in via GitHub/Google/Magic Link, lands on `/dashboard`, refreshing preserves session, signing out returns them to the gated landing page.

### Phase 3 — Database, Seeding & Dashboard Data Layer
**Goal:** Real data flows from Postgres into every chart and the live counter.

1. Write `prisma/schema.prisma` (§2.2), run `npx prisma migrate dev --name init`.
2. Apply RLS policies (§2.3) via Supabase SQL editor or a Prisma migration `.sql` hook.
3. Write and run `prisma/seed.ts` (§2.4) — verify 2,000+ rows with `npx prisma studio`.
4. Build Server Actions in `lib/actions/jobs.ts`:
   - `getFilteredJobs(filters)` → paginated rows for the table.
   - `getSalaryDistribution(filters)` → bucketed salary ranges for Card 1.
   - `getRemoteBreakdown(filters)` → grouped counts for Card 2's donut.
   - `getExperienceSalaryCurve(filters)` → avg salary per experience level for Card 3.
5. Build `lib/actions/stats.ts` → `getLiveUserCount()`, wire into both the landing widget and dashboard header.
6. Replace all Phase 1 mock data (teaser chart, counter) with real queries.

**Exit criteria:** Every number on the landing page and dashboard originates from the seeded Postgres data — zero hardcoded arrays remain in the codebase.

### Phase 4 — Interactive Dashboard, Filtering & Polish
**Goal:** The full Bento Grid dashboard is live, filterable, animated, and production-hardened.

1. Build `FilterBar` (multiselects for Tech Stack, Job Title, Country, Experience Level) using Shadcn `Command` + `Popover` for searchable multiselects.
2. Wire filter state (URL search params via `useSearchParams`/`nuqs`, so filters are shareable/bookmarkable) → triggers Server Action re-fetches.
3. Build the four bento cards (§3.3) with Tremor (`BarChart`, `DonutChart`) and Recharts (`AreaChart`/`LineChart` for the correlation curve).
4. Implement the staggered chart-update animation on filter change (§3.4).
5. Build `RecentPostingsTable` with pagination (Shadcn `Table` + simple offset pagination via Server Action).
6. Add loading/skeleton states (`loading.tsx` + Shadcn `Skeleton`) for the initial dashboard load and per-filter-change transitions.
7. Add empty states ("No roles match these filters — try widening your search") in the interface's voice, not a generic "no data" message.
8. Full accessibility pass (§3.5): keyboard nav through filters and table, focus rings, `prefers-reduced-motion` check, chart `aria-label`s.
9. Lighthouse/perf pass: verify Server Component data fetching keeps dashboard TTFB low; lazy-load Recharts/Tremor bundles where possible.
10. Deploy to Vercel, connect `lokajob.dev`, set production environment variables, run seed against production database once.

**Exit criteria:** A logged-in user can filter by any combination of Tech Stack / Job Title / Country / Experience Level, all four cards update in sync with a smooth animation, the table paginates correctly, and the whole flow is keyboard-accessible and responsive from 375px to 1440px+.

---

## 5. Post-Launch Considerations (Not in Scope for v1, Noted for Roadmap)

- Real data ingestion pipeline (replace/augment seed data with a scheduled scraper or CSV import job).
- Per-user saved filter presets (would require a `Profile ↔ SavedFilter` relation).
- CSV/PNG export of chart views.
- Localized currency display (raw currency + FX rate already reserved in schema comments, §2.2).

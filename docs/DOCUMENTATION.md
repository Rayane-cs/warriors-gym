# Warriors Gym — Repository Documentation

Complete technical reference for the **Warriors Gym** (Ouled Fares, Chlef, Algeria) website, owner dashboard (`/admin`), Flask API, and Supabase schema.

## 1. Overview

| Component | Stack | Hosting / Path |
| --- | --- | --- |
| Public website & `/admin` dashboard | Vue 3.5, Vite 6.4, `@supabase/supabase-js` | Vercel (`website/` root) |
| Backend API | Python 3.12, Flask 3, `PyJWT[crypto]`, `requests` | Vercel (`backend/` root) |
| Database & Auth | Supabase Postgres 17, Auth (Email/Password + TOTP 2FA), RLS | Supabase (`eu-west-1`) |
| Brand & 3D assets | PNG, WebP, MP4, SVG, OBJ/MTL/GLB | `assets/`, `website/public/` |

All user-facing pages support **English (EN)**, **French (FR)**, and **Arabic (AR, RTL)**.

## 2. Architecture

```mermaid
flowchart LR
  User["Visitor or Owner Browser"] --> Web["Frontend Vercel (website/)"]
  Web -->|"GET /api/content (rewrite)"| Api["Flask API Vercel (backend/)"]
  Web -->|"/admin auth + TOTP (aal2)"| Auth["Supabase Auth"]
  User -->|"/admin PUT / POST with Bearer JWT"| Api
  Api -->|"Verify JWKS + sub + aal2"| Auth
  Api -->|"PostgREST + RLS (anon / user JWT)"| Db["Supabase Postgres"]
```

- **Public reads:** `website/src/App.vue` fetches `/api/content` (proxied via `website/vercel.json` rewrite to `backend/`). If the API is unreachable or not yet migrated, the site falls back to `website/src/data/defaultContent.js`.
- **Owner writes:** `/admin` signs in directly with Supabase Auth, enforces TOTP MFA (`aal2`), and sends the user's JWT as a `Bearer` token to Flask. Flask verifies the JWT via JWKS, checks the owner's `sub` UUID and `aal2` claim, runs strict allow-list validation, and forwards the same user JWT to Supabase PostgREST so Postgres RLS enforces access control a second time.

## 3. Repository Structure

```text
warriors-gym/
├── assets/
│   ├── branding/               # Brand guidelines, logos (2D & 3D OBJ/MTL/GLB), README SVGs
│   ├── photos/                 # Source entrance photos
│   └── README.md
├── backend/
│   ├── .python-version         # Pins Python 3.12 for Vercel
│   ├── app.py                  # Flask application & API routes
│   ├── auth.py                 # JWKS JWT verification (ES256/RS256, sub, aal2)
│   ├── migrations/
│   │   └── 001_gym_content.sql # Schema, history trigger, RLS policies, seed data
│   ├── requirements.txt        # Flask, PyJWT[crypto], requests
│   ├── tests/
│   │   └── test_api.py         # API & validation tests
│   └── validation.py           # Strict allow-list payload validation
├── docs/
│   ├── DOCUMENTATION.md        # This file
│   ├── gym-profile-scraped.md  # Source gym details
│   ├── project-checklist.md    # Project checklist
│   └── vercel-deployment.md    # Vercel deployment notes
├── website/
│   ├── index.html              # SPA entry HTML
│   ├── package.json            # npm scripts & dependencies
│   ├── vercel.json             # API rewrite, SPA rewrites, cache & CSP headers
│   ├── vite.config.js          # Vite configuration
│   ├── public/
│   │   ├── favicon.png
│   │   ├── images/             # Optimized WebP/JPG/PNG imagery & silhouettes
│   │   └── videos/             # gym-drone-tour.mp4
│   └── src/
│       ├── main.js             # Entry point (lazy-loads AdminApp on /admin)
│       ├── App.vue             # Public site shell + /api/content fetch
│       ├── style.css           # Design tokens & global mobile-first styles
│       ├── admin/
│       │   ├── AdminApp.vue          # /admin owner dashboard UI & logic
│       │   ├── adminTranslations.js  # EN / FR / AR copy for /admin
│       │   └── supabase.js           # Browser Supabase client
│       ├── components/
│       │   ├── AboutSection.vue
│       │   ├── CustomCursor.vue
│       │   ├── HoursSection.vue
│       │   ├── LogoLoader.vue
│       │   ├── PricingSection.vue
│       │   ├── SiteFooter.vue
│       │   └── VideoSection.vue
│       ├── composables/
│       │   └── useInteractions.js
│       └── data/
│           ├── defaultContent.js     # Fallback content matching API schema
│           ├── gymInfo.js            # Static gym info & public metadata
│           └── translations.js       # EN / FR / AR copy for public site
├── LICENSE
└── README.md
```

## 4. Frontend (`website/`)

### Public Site
- Built with Vue 3 + Vite; code-split so `/admin` (`AdminApp.vue` + `@supabase/supabase-js`) is never downloaded by regular visitors.
- Displays opening hours (Saturday–Friday, `Africa/Algiers` / `UTC+1`), membership plans (8 / 12 / 16 sessions + registration fee), about section, drone tour video, Google Maps embed, contact links, and footer.
- `website/vercel.json` sets:
  - `/api/(.*)` rewrite to the backend Vercel deployment.
  - `/admin`, `/admin/(.*)`, and `/((?!api/).*)` SPA rewrites to `/index.html` (`trailingSlash: false`).
  - Long-lived cache headers for `/assets/*` (immutable), `/images/*`, and `/videos/*`.
  - Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a strict `Content-Security-Policy` allowing Google Fonts, Google Maps embeds, and the Supabase project URL).

### Owner Dashboard (`/admin`)
- Lazy-loaded via `website/src/main.js`.
- Authentication: Email/Password sign-in via Supabase Auth with mandatory TOTP 2FA (`aal2`). If `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` are missing, it displays a configuration notice instead of crashing.
- **Editor tabs:** Hours, Plans, Gym Info, and Preview.
- **UX features:**
  - **Women closed this day** toggle alongside **Men closed this day**. *Note: `womenClosed` is handled strictly in the frontend and stripped before sending payloads to the API so the backend's strict allow-list validation stays unchanged.*
  - Plans savings and per-session calculations are labeled as **student** prices.
  - **Preview** highlights changes (`old → new`), labels the registration fee explicitly, and omits repeated `(DA)` suffixes.
  - Header shows `Last saved: date, time` (locale-formatted) instead of raw version counters.
  - Inline field validation blocks saving on overlapping slots, end times `<=` start times, empty/negative prices or registration fees, and `student > standard`.
  - `aria-live` toast notifications for saving, saved (~5 min live-site CDN cache notice), failed (with **Retry**), undone, session expired, and offline states.
  - **Unsaved changes** badge, `beforeunload` warning, and confirmation dialogs before leaving/signing out, removing a plan, removing a time slot, or undoing changes.
  - Skippable first-visit tour (**Hours → Plans → Gym Info → Preview → Save → Undo**), persisted in `localStorage` (`warriors_admin_tour_done`) and reopenable from the **Help** button.
  - One-line hints under confusing fields and a **Help** panel (price edits, hours edits, undo, and lost authenticator phone recovery steps).
  - Subtle `150–250 ms` Vue `<Transition>` / `<TransitionGroup>` and CSS animations honoring `prefers-reduced-motion: reduce`.
  - Full EN / FR / AR support with logical RTL CSS properties, designed down to `360 px` width with keyboard and screen-reader support.

## 5. Backend API (`backend/`)

Configured for Vercel Python (`backend/.python-version` = `3.12`), `MAX_CONTENT_LENGTH = 32 KB`, and security headers applied to every response (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

### Endpoints

| Method | Path | Auth | Cache Policy | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/` | Public | `no-store` | Service identity (`{"service": "warriors-gym-api", "ok": true}`). |
| `GET` | `/api/health` | Public | `no-store` | Health check (`{"ok": true}`). |
| `GET` | `/api/content` | Public | `public, max-age=60, s-maxage=300` + `Vercel-CDN-Cache-Control: max-age=300, stale-while-revalidate=60` | Returns the live row (`id = 1`) from `gym_content`. |
| `PUT` | `/api/content` | Owner + `aal2` | `no-store` | Validates payload strictly, updates `gym_content` (`id = 1`) via user JWT. |
| `GET` | `/api/content/history` | Owner + `aal2` | `no-store` | Returns up to 20 recent version metadata rows (`id, version, saved_at`). |
| `POST` | `/api/content/undo` | Owner + `aal2` | `no-store` | Restores the latest snapshot from `gym_content_history` into `gym_content`. |

### Authentication (`backend/auth.py`)
- Extracts `Authorization: Bearer <token>`.
- Fetches and caches signing keys from `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` (`lifespan=3600`).
- Verifies signature (`ES256` or `RS256`), `exp`, `iss` (`{SUPABASE_URL}/auth/v1`), `aud` (`authenticated`), and `sub`.
- Rejects with `403` if `sub != OWNER_USER_ID` or if `aal != "aal2"`.

### Strict Payload Validation (`backend/validation.py`)
`validate_content_payload()` enforces exact allowed keys (rejects extra or missing fields):
- Top-level: `hours`, `plans`, `registrationFee` (int `0..100000`), `gymInfo`.
- `hours`: exactly 7 unique days (`sat`–`fri`), normalized to `sat → fri` order.
  - Per day: `key`, `menClosed` (bool), `slots` (list, max 6).
  - Per slot: `type` (`men` or `women`), `start`/`end` (`HH:MM` or `24:00`, `start < end`). Rejects `men` slots when `menClosed` is `true`.
- `plans`: 1 to 6 items.
  - Per plan: `id` (`^[a-zA-Z0-9_-]{1,24}$`, unique), `sessions` (`1..100`), `standard` (`1..100000`), `student` (`1..100000`, `student <= standard`), `bestValue` (bool).
- `gymInfo`: `address` & `landmark` (each `{en, fr, ar}`, max 240 chars), `phoneDisplay`, `phoneHref` (`tel:...`), and optional `https://` URLs (`whatsappHref`, `mapsUrl`, `instagramUrl`, `facebookUrl`, `youtubeUrl`).

## 6. Database & Security (`backend/migrations/001_gym_content.sql`)

- **`public.gym_content`** — Single-row table (`id = 1` enforced by check constraint) storing `hours`, `plans`, `registration_fee`, `gym_info`, `version`, `updated_at`, and `updated_by`.
- **`public.gym_content_history`** — Append-only history table with an index on `saved_at desc`.
- **Trigger (`trg_record_gym_content_history`)** — Runs `public.record_gym_content_history()` (`SECURITY INVOKER`) before every update to snapshot the previous row into `gym_content_history`, increment `version`, and set `updated_at` / `updated_by`.
- **Row Level Security (RLS):**
  - Enabled on both tables; default privileges revoked from `anon` and `authenticated`.
  - Public `SELECT` on `gym_content`.
  - `INSERT`/`UPDATE` on `gym_content` and `SELECT`/`INSERT` on `gym_content_history` require `auth.uid() = <OWNER_USER_ID>` **and** `(auth.jwt() ->> 'aal') = 'aal2'`.
  - **Fail-closed default:** The migration file ships with the placeholder UUID `00000000-0000-0000-0000-000000000000`. Replace it with the real owner Auth UUID before running the migration.

## 7. Environment Variables

Never store or expose Supabase secret / `service_role` keys in the frontend or backend.

### Frontend (`website/` — Vercel Type: `Config`)
| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public Supabase publishable key |

*(Set as Vercel type **`Config`**, not **`Secret`**, because Vite embeds `VITE_*` variables into the client bundle at build time.)*

### Backend (`backend/` — Vercel)
| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Public Supabase publishable key |
| `OWNER_USER_ID` | Supabase Auth UUID of the gym owner account |

## 8. Local Development & Commands

Run from the repository root (`warriors-gym/`). On Windows PowerShell 5, chain commands with `;` rather than `&&`.

```powershell
# Install frontend dependencies
npm --prefix "website" ci

# Start Vite dev server
npm --prefix "website" run dev

# Build production bundle (verifies code splitting)
npm --prefix "website" run build

# Preview production build
npm --prefix "website" run preview
```

```powershell
# Install backend dependencies (in a Python 3.12 venv)
pip install -r backend/requirements.txt

# Run backend API unit tests
python -m pytest backend/tests/test_api.py
```

## 9. Brand & Design System Tokens

Defined in `website/src/style.css`:

| Token | Value | Usage |
| --- | --- | --- |
| `--gold` | `#ffcc03` | Primary brand accent & actions |
| `--obsidian` | `#070604` | Page background |
| `--iron` | `#12100d` | Primary surface / cards |
| `--iron-elevated` | `#191612` | Elevated panels & modals |
| `--slate` | `#2b2720` | Borders & dividers |
| `--chalk` | `#fffafa` | Primary text (Snow White) |
| `--muted` | `#b5afa2` | Secondary text & hints |
| Men slot accent | `#5eb3ff` | Schedule differentiation |
| Women slot accent | `#ff8ac0` | Schedule differentiation |

## 10. Pending Setup & Verification Items

- Execute `backend/migrations/001_gym_content.sql` in Supabase after replacing the placeholder owner UUID with the real Auth user UUID.
- Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` on the frontend Vercel project as `Config` variables, then redeploy.
- Run `backend/tests/test_api.py` in a Python 3.12 environment with Flask installed.
- Perform a live browser pass on `/admin` (Save, Undo, toasts, `360 px` layout, keyboard navigation, and screen-reader checks) once Supabase is connected.

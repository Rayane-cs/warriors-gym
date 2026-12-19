<div align="center">

<img src="./assets/branding/warriors-logo-transparent.png" alt="Warriors Gym Logo" width="128" />

<br />

<img src="./assets/branding/readme-banner.svg" alt="Warriors Gym — Ouled Fares, Chlef" width="100%" />

<br />

<img src="./assets/branding/tech-badges.svg" alt="Vue 3.5 · Vite 6.4 · Vercel · EN FR AR RTL · MIT License" width="82%" />

<br />

**Official web application for Warriors Gym** — Ouled Fares, Chlef, Algeria.  
Built with a dark obsidian &amp; gold aesthetic, live Algiers schedule tracking, multilingual RTL support, and production-ready Vercel configuration.

</div>

---

## Visual Showcase

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./website/public/images/hero-entrance-800.webp" alt="Warriors Gym storefront entrance" width="100%" />
      <br />
      <sub><b>Storefront &amp; Hero Entrance</b> — Mobile-first door-focused framing</sub>
    </td>
    <td width="50%" align="center">
      <img src="./website/public/images/about-floor-640.webp" alt="Warriors Gym training floor" width="100%" />
      <br />
      <sub><b>Training Floor</b> — Strength, cardio &amp; free-weight area</sub>
    </td>
  </tr>
</table>

---

## Key Features

| Area | Highlights |
| :--- | :--- |
| **Multilingual & RTL** | Instant switching between **English (EN)**, **French (FR)**, and **Arabic (AR RTL)** with tailored typography (`Bebas Neue`, `Oswald`, `Inter`, `Cairo`). |
| **Hero & Navigation** | Responsive WebP hero (`800w` / `1280w` / `1920w`) with mobile entrance crop, film grain & vignette, Dynamic Island navbar, custom desktop cursor, and logo loader. |
| **Video Tour** | Full-viewport `100svh` drone tour section with `IntersectionObserver` muted autoplay/pause, WebP poster fallback, and corner play/pause control. |
| **About Bento Grid** | Hybrid editorial header + Bento identity cards with lazy-loaded floor photo, animated session timeline bar, and eased stat counters (`2,200 DA`, `~1 km`, `4.4 / 5`). |
| **Live Schedule** | Real-time `Africa/Algiers` (`UTC+1`) status card (`OPEN NOW` / `CLOSED`), desktop proportional timeline (`06:00–24:00`), mobile Men/Women toggle, and `1200×1500` PNG poster export. |
| **Membership Pricing** | Clean 8 / 12 / 16 sessions/month cards with eased price counters, **BEST VALUE** highlight, student discount banner, and direct phone/WhatsApp call-to-action. |
| **Location & Contact** | Click-to-load Google Maps facade (`~1 km` from Hassiba Benbouali University), verified links to Instagram, Facebook, YouTube, and one-tap call action. |
| **Performance & Polish** | Async chunk splitting with `1200px` `rootMargin` & `requestIdleCallback` prefetch, GPU-composited background effects, `prefers-reduced-motion`, and immutable Vercel cache headers. |

---

## Weekly Schedule (`UTC+1` · Algiers)

| Days | Men | Women |
| :--- | :--- | :--- |
| **Sat, Sun, Tue, Wed** | `07:00 – 11:30` &amp; `16:30 – 23:30` | `12:00 – 16:30` |
| **Mon, Thu** | `12:00 – 23:30` | `08:00 – 12:00` |
| **Friday** | `CLOSED` | `14:00 – 17:00` |

---

## Membership Pricing

| Plan | Standard | Student | Savings | Per Session (Student) |
| :--- | :---: | :---: | :---: | :---: |
| **8 sessions / month** | `2,500 DA` | `2,200 DA` | `300 DA` | `≈ 275 DA` |
| **12 sessions / month** | `3,000 DA` | `2,600 DA` | `400 DA` | `≈ 217 DA` |
| **16 sessions / month** *(Best Value)* | `3,500 DA` | `3,000 DA` | `500 DA` | `≈ 188 DA` |

<sub>All plans include a one-time <b>500 DA registration fee</b>. Valid student ID card required at the front desk.</sub>

---

## Brand Identity & Color System

<div align="center">
  <img src="./assets/branding/palette-swatches.svg" alt="Warriors Gym Brand Color Palette" width="100%" />
</div>

- **Display / Accent Fonts:** `Bebas Neue` & `Oswald`
- **Body / UI Font:** `Inter` (LTR) & `Cairo` (Arabic RTL)
- **Motion:** GPU-composited transforms, staggered entrance animations, and `prefers-reduced-motion` support
- **Logo Policy:** Use the exact unmodified Spartan-kettlebell mark located in [`assets/branding/`](./assets/branding/)

---

## Repository Structure

```text
warriors-gym/
├── website/                         # Vue 3 + Vite frontend (Vercel root)
│   ├── src/
│   │   ├── components/
│   │   │   ├── AboutSection.vue     # Editorial header + Bento identity grid
│   │   │   ├── CustomCursor.vue     # Desktop custom Warrior pointer
│   │   │   ├── HoursSection.vue     # Live Algiers clock, timeline & PNG export
│   │   │   ├── LogoLoader.vue       # Intro loading screen
│   │   │   ├── PricingSection.vue   # Monthly plans & student discount banner
│   │   │   ├── SiteFooter.vue       # Verified social links & footer
│   │   │   └── VideoSection.vue     # Drone tour autoplay section
│   │   ├── data/
│   │   │   ├── gymInfo.js           # Verified gym metadata & contact info
│   │   │   └── translations.js      # EN / FR / AR (RTL) copy dictionaries
│   │   ├── App.vue                  # Root layout, lazy loading & prefetch
│   │   ├── main.js                  # App entry point
│   │   └── style.css                # Brand tokens, mobile-first layout & FX
│   ├── public/
│   │   ├── favicon.png
│   │   ├── images/                  # Responsive WebP hero, floor & logos
│   │   └── videos/                  # Drone tour MP4
│   ├── index.html                   # SEO, Open Graph & Twitter metadata
│   ├── package.json
│   ├── vite.config.js
│   └── vercel.json                  # Build, SPA rewrites, cache & security headers
├── assets/
│   ├── branding/                    # Logos, brand guidelines & README SVGs
│   ├── photos/                      # Optimized web photos
│   └── raw/                         # (gitignored) Original unedited shoots
├── docs/                            # Gym profile, checklist & Vercel guide
├── billing/                         # (gitignored) Invoices & billing tracker
├── contracts/                       # (gitignored) Client agreements
├── licenses/                        # (gitignored) License receipts
├── client-notes/                    # (gitignored) Admin notes
├── .gitignore
├── LICENSE
└── README.md
```

---

## Quick Start

```bash
# 1. Move into the frontend folder
cd website

# 2. Install dependencies
npm install

# 3. Start the local dev server
npm run dev
```

Build and preview the production bundle:

```bash
npm run build
npm run preview
```

---

## Deploy on Vercel

1. Import this GitHub repository into Vercel.
2. Set **Root Directory** to `website`.
3. `website/vercel.json` automatically configures:
   - **Framework:** `vite`
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Headers:** immutable caching for `/assets/*`, 30-day caching for `/images/*` & `/videos/*`, plus security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`)
4. Click **Deploy**.

For more details, see [`docs/vercel-deployment.md`](./docs/vercel-deployment.md).

---

## Gym Details & Links

| Channel | Link / Details |
| :--- | :--- |
| **Address** | `66HP+92C Warriors gym, Ouled Fares 02000, Algérie` *(~1 km from Université Hassiba Benbouali de Chlef)* |
| **Phone** | `+213 559 38 37 87` |
| **Google Maps** | [Open Location](https://maps.app.goo.gl/6w1LU4okLQCLzZY77) |
| **Instagram** | [@warriors_gym.dz](https://www.instagram.com/warriors_gym.dz/?hl=en) |
| **Facebook** | [Warriors Gym](https://www.facebook.com/profile.php?id=100077509265355) |
| **YouTube** | [Watch Video](https://www.youtube.com/watch?v=z-18H6qlFbY) |

---

## Privacy Notice

Client-sensitive folders (`billing/`, `contracts/`, `licenses/`, `client-notes/`, and `assets/raw/`) as well as PowerShell cache artifacts (`Microsoft/`) are excluded via `.gitignore` and must never be pushed to GitHub.

<div align="center">
  <sub>© Warriors Gym — Ouled Fares, Chlef · Licensed under the <a href="./LICENSE">MIT License</a></sub>
</div>

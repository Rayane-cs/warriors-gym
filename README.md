# Warriors Gym — Full Project Repository

Complete client project for **Warriors Gym** (Ouled Fares, Chlef, Algeria), built with **Vue 3 + Vite** and configured for **Vercel** hosting.

## Repository Structure

```text
warriors-gym/
├── website/              # Vue 3 + Vite frontend (deployed to Vercel)
│   ├── src/
│   │   ├── data/         # Verified gym metadata (hours, location, contact)
│   │   ├── components/   # Reusable Vue components
│   │   ├── App.vue
│   │   ├── main.js
│   │   └── style.css
│   ├── public/
│   ├── package.json
│   ├── vite.config.js
│   └── vercel.json
├── assets/               # Brand assets & media
│   ├── branding/         # Logos, icons, color specs
│   ├── photos/           # Optimized web photos
│   └── raw/              # (gitignored) Original unedited shoots/files
├── docs/                 # Scraped gym info, deployment guide, checklist
├── billing/              # (gitignored) Invoices & billing tracker
├── contracts/            # (gitignored) Client agreements & scope docs
├── licenses/             # (gitignored) Private asset/font license receipts
├── client-notes/         # (gitignored) Admin notes & access checklist
├── .gitignore
├── LICENSE
└── README.md
```

## Quick Start (Vue 3)

```bash
cd website
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Hosting on Vercel

Import the repository in Vercel and set **Root Directory** to `website`.
- Framework Preset: `Vite`
- Build Command: `npm run build`
- Output Directory: `dist`

See [`docs/vercel-deployment.md`](./docs/vercel-deployment.md) for full steps.

## Privacy Notice

Client-sensitive folders (`billing/`, `contracts/`, `licenses/`, `client-notes/`, and `assets/raw/`) are excluded via `.gitignore` and must never be pushed to GitHub.

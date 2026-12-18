# Deploying `website/` to Vercel

Because this repository holds the full client project (`docs/`, `assets/`, plus gitignored private folders), the Vue app lives inside `website/`.

## Option 1: Vercel Dashboard (Recommended)

1. Push this repo to GitHub (double-check `git status` first so no private folders are staged).
2. Go to https://vercel.com/new and import `warriors-gym`.
3. Under **Project Settings → Root Directory**, select `website`.
4. Confirm build settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Click **Deploy**. Every push to `main` will automatically redeploy.

## Option 2: Vercel CLI

```bash
npm i -g vercel
cd website
vercel
```

For production:

```bash
vercel --prod
```

## Notes

- `website/vercel.json` is already configured with SPA rewrites so Vue routes work cleanly on refresh.
- Never upload `billing/`, `contracts/`, `licenses/`, or `client-notes/` to Vercel or GitHub.

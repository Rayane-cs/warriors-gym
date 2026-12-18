# Project Launch Checklist

## Discovery & Content
- [x] Create full project repository structure
- [x] Configure `.gitignore` for private client folders
- [x] Scrape public business info (address, coordinates, phone, hours, rating)
- [ ] Collect membership pricing & class schedule from Facebook/owner
- [ ] Gather official logo & optimized gym photos into `assets/`
- [ ] Confirm men/women hours and coaching details

## Website (Vue 3)
- [x] Scaffold Vue 3 + Vite app inside `website/`
- [x] Wire verified gym info into `website/src/data/gymInfo.js`
- [ ] Install dependencies (`npm install`) and review locally (`npm run dev`)
- [ ] Add real gym photos & pricing cards
- [ ] Connect WhatsApp / phone CTA and interactive Google Maps embed
- [ ] Add Arabic / French language toggle if requested by client

## Deployment & Handoff
- [ ] Push clean repo to GitHub (verify `billing/`, `contracts/`, `licenses/`, `client-notes/` stay untracked)
- [ ] Deploy `website/` on Vercel
- [ ] Configure custom domain (if purchased)
- [ ] Finalize billing sheet & signed contract in private folders

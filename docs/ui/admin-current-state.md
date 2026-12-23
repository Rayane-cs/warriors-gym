# `/admin` Dashboard — Current State (As-Built Reference)

Source audited:
- `website/src/admin/AdminApp.vue` (lines 1–2241)
- `website/src/admin/adminTranslations.js` (lines 1–572)
- `website/src/admin/supabase.js` (lines 1–16)
- `website/src/style.css` (lines 1–120 — CSS custom properties & global base rules)
- `website/src/main.js` (lines 1–13 — `/admin` route mounting)
- `website/index.html` (lines 1–57 — Google Fonts loaded)

No Tailwind CSS is used in `website/src/admin/`. All styling is Vue `<style scoped>` CSS referencing custom properties declared in `:root` in `website/src/style.css`.

This document records the current implementation only — no redesign proposals or code changes are included.

---

## Global Shell & Persistent Header

1. **Name & Purpose:** `.admin-shell` and `.admin-header` — wraps every `/admin` view, displays branding, lets the owner switch UI language (`EN` / `FR` / `AR`), open Help (dashboard only), navigate back to `/`, or sign out (when a session exists).
2. **Entry Condition:** Always rendered when `window.location.pathname === '/admin'` or starts with `'/admin/'` (`website/src/main.js`).
3. **Full Layout (top to bottom):**
   - Sticky top bar (`.admin-header`)
     - Left: `.admin-brand` — logo image, brand name, subtitle
     - Right: `.admin-header-actions` — language segmented control, Help button (conditional), Back to website button, Sign out button (conditional)
   - Fixed toast region (`.toast-region`) — documented separately below
   - Centered `<main class="admin-main">` containing the active screen/card
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Outer wrapper | `<div class="admin-shell">` | — | Container | `min-height: 100svh`, bg `var(--obsidian)` (`#070604`), color `var(--chalk)` (`#fffafa`), bottom padding `calc(5.75rem + env(safe-area-inset-bottom))` |
| Header bar | `<header class="admin-header">` | — | Landmark / Navigation | Sticky `top: 0`, `z-index: 20`, flex-wrap space-between, gap `0.65rem`, padding `0.85rem 1rem`, bg `rgba(18, 16, 13, 0.94)`, `backdrop-filter: blur(12px)`, `1px solid var(--slate)` bottom border |
| Brand logo | `<img>` | `alt="Warriors Gym"` | Display-only | `src="/images/warriors-logo-transparent.png"`, `width="34" height="34"` |
| Brand title | `<strong>` | `WARRIORS GYM` | Display-only | `var(--font-display)`, `1.2rem`, `letter-spacing: 0.05em`, `line-height: 1` |
| Brand subtitle | `<span>` | `Owner Dashboard` | Display-only | `0.74rem`, `var(--muted)` |
| Language switcher | `<div class="lang-switch" role="group" aria-label="Language">` | `EN` / `FR` / `AR` | Navigation / Control | `inline-flex`, `1px solid var(--slate)`, `border-radius: 999px`, `overflow: hidden`; buttons: `0.72rem`, weight `700`, padding `0.35rem 0.6rem`; active: bg `var(--gold)`, color `var(--obsidian)` |
| Help button | `<button type="button" class="btn-ghost">` | `Help` | Button | Shown only when `viewMode === 'dashboard'`. `0.76rem`, padding `0.36rem 0.65rem`, `1px solid var(--slate)`, `border-radius: 10px` |
| Back to site button | `<button type="button" class="btn-ghost">` | `Back to website` | Navigation / Button | Always visible. Same `.btn-ghost` style |
| Sign out button | `<button type="button" class="btn-ghost">` | `Sign out` | Button | Shown whenever `session` is truthy (includes MFA screens, not just dashboard). Same `.btn-ghost` style |

5. **Interactive Behavior:**
   - **Language buttons:** Sets `lang.value = code`, watched immediately: writes `localStorage['warriors_lang']`, sets `document.documentElement.lang = val` and `document.documentElement.dir = val === 'ar' ? 'rtl' : 'ltr'`. No reload, no confirmation.
   - **Help button:** Sets `helpOpen.value = true`.
   - **Back to website button:** Calls `requestBackToSite()`. If `hasUnsavedChanges` is true, opens confirmation dialog (`Discard unsaved changes?`); otherwise redirects immediately via `window.location.href = '/'`.
   - **Sign out button:** Calls `requestLogout()`. If `hasUnsavedChanges` is true, opens confirmation dialog (`Sign out with unsaved changes?`); otherwise calls `performLogout()` immediately.
6. **Responsive Behavior:** Header uses `flex-wrap: wrap` with no media query; at narrow widths `.admin-header-actions` wraps below `.admin-brand`. No hamburger menu or drawer.
7. **Accessibility Notes:**
   - `.lang-switch` has `role="group"` and hardcoded English `aria-label="Language"` (not translated). Language buttons lack `aria-pressed`.
   - Keyboard focus uses `outline: 2px solid var(--gold); outline-offset: 2px` on `:focus-visible`.
   - Contrast: `var(--muted)` (`#b5afa2`) on `#12100d` / `#070604` is high contrast; active lang button `#070604` on `#ffcc03` is high contrast.
8. **Animations / Transitions:** `.lang-switch button` transitions `background 180ms ease, color 180ms ease`. `.btn-ghost` transitions `background 180ms ease, border-color 180ms ease, color 180ms ease`. Disabled when `prefers-reduced-motion: reduce`.
9. **Known Rough Edges:**
   - `admin-shell` always reserves `calc(5.75rem + env(safe-area-inset-bottom))` bottom padding even on login/2FA screens where no bottom `.action-bar` is rendered.
   - `aria-label="Language"` is hardcoded in English instead of `t.*`.
   - `requestBackToSite()` checks `hasUnsavedChanges` globally, though `form` is initialized to `DEFAULT_CONTENT` until `loadContent()` finishes; normally safe on auth screens.
   - Global `style.css` sets `h1, h2, h3 { font-family: var(--font-display); }`, which `AdminApp.vue` overrides on `h2` (`var(--font-accent)`) and leaves `h3` inheriting `var(--font-display)`.
   - `window.location.href = '/'` does a full page reload to exit `/admin`.

---

## Screen 1: Sign In (`viewMode === 'login'`)

1. **Name & Purpose:** Owner Sign In — authenticates the gym owner using email and password via Supabase Auth.
2. **Entry Condition:** `isSupabaseConfigured === true`, `authLoading === false`, and either no active Supabase session (`!session.value`), or after logout, or after clicking "Back to sign in" from Password Reset.
3. **Full Layout (top to bottom):**
   - Centered card (`.admin-card.auth-card`)
     - Heading (`<h1>`)
     - Subtitle (`<p class="muted">`)
     - `<form class="stack">`:
       - Email field (`<label class="field">`)
       - Password field (`<label class="field">`)
       - Conditional error alert (`<p class="alert alert-error" role="alert">`)
       - Primary submit button (`<button type="submit" class="btn-gold">`)
       - Forgot password text link button (`<button type="button" class="link-btn">`)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Card | `<section class="admin-card auth-card">` | — | Container | `max-width: 28rem`, margin `1.75rem auto`, bg `var(--iron-elevated)` (`#191612`), `1px solid var(--slate)`, radius `14px`, padding `1rem`, flex column gap `0.9rem` |
| Heading | `<h1>` | `Owner Sign In` | Display-only | `var(--font-display)`, `2rem`, `letter-spacing: 0.04em`, `line-height: 1`, uppercase (inherited) |
| Subtitle | `<p class="muted">` | `Sign in with your email and password. Two-factor authentication (TOTP) is required to save changes.` | Display-only | `0.88rem`, `var(--muted)`, `line-height: 1.45` |
| Email label + input | `<label class="field">` > `<span>` + `<input>` | `Email` | Input | `type="email"`, `autocomplete="email"`, `required`. Label `0.78rem` weight `600` `var(--muted)`. Input bg `var(--obsidian)`, border `1px solid var(--slate)`, radius `10px`, padding `0.62rem 0.7rem`, font `0.92rem` |
| Password label + input | `<label class="field">` > `<span>` + `<input>` | `Password` | Input | `type="password"`, `autocomplete="current-password"`, `required`. Same input styling |
| Auth error | `<p class="alert alert-error" role="alert">` | Dynamic `error.message` from Supabase | Display-only / Error | Bg `rgba(224, 90, 101, 0.14)`, border `rgba(224, 90, 101, 0.4)`, color `#ff9ba3`, radius `10px`, padding `0.65rem 0.85rem`, `0.85rem` |
| Submit button | `<button type="submit" class="btn-gold">` | `Sign in` / `Signing in…` | Button | Full-width in flex column. Bg `var(--gold)`, color `var(--obsidian)`, radius `10px`, padding `0.68rem 1.15rem`, weight `800`, `0.88rem`. Disabled opacity `0.48` |
| Forgot password | `<button type="button" class="link-btn">` | `Forgot password?` | Navigation / Button | Transparent, color `var(--gold)`, `0.84rem`, underlined, `align-self: center`, weight `600` |

5. **Interactive Behavior:**
   - **Submit (`handleLogin`):** Prevents default, clears `authError` and `authMessage`, sets `authBusy = true` (disables submit button, changes label to `Signing in…`). Calls `supabase.auth.signInWithPassword({ email: email.value.trim(), password: password.value })`.
     - Error: displays raw `error.message` in `.alert-error`.
     - Success: clears `password`, calls `syncSessionState()` which routes to `mfa-verify`, `mfa-enroll`, or `dashboard` depending on AAL level and verified TOTP factors.
   - **Forgot password:** Sets `viewMode = 'reset'` and clears `authError` and `authMessage`.
   - **Validation:** Native HTML5 `type="email"` and `required` only; no custom client-side validation messages.
6. **Responsive Behavior:** Single column; `.auth-card` constrained to `max-width: 28rem` inside `.admin-main` (`padding: 1.15rem 0.85rem`). No breakpoints.
7. **Accessibility Notes:**
   - Inputs are implicitly associated via wrapping `<label class="field">`.
   - Error alert uses `role="alert"`.
   - No password visibility toggle.
   - Keyboard focus ring visible (`2px solid var(--gold)`, offset `2px`).
   - Tab order: Header actions → Email → Password → Sign in → Forgot password.
8. **Animations / Transitions:** None on screen switch (no `<Transition>` around `v-if` viewMode blocks). Button transitions `background 180ms ease, transform 150ms ease, opacity 150ms ease`; inputs transition `border-color 180ms ease`.
9. **Known Rough Edges:**
   - No loading spinner on Sign in button (unlike Save button).
   - No view transition between login/reset/MFA/dashboard states.
   - Error message is raw English from Supabase (`error.message`), not translated for FR/AR users.
   - No `name` attributes on inputs (minor for some password managers, though `autocomplete` is set).

---

## Screen 2: Password Reset (`viewMode === 'reset'`)

1. **Name & Purpose:** Reset password — lets the owner request a password reset email via `/api/auth/forgot-password`.
2. **Entry Condition:** User clicks "Forgot password?" on the Sign In screen.
3. **Full Layout (top to bottom):**
   - Centered card (`.admin-card.auth-card`)
     - Heading (`<h1>`)
     - Subtitle (`<p class="muted">`)
     - `<form class="stack">`: Email input, conditional success alert, conditional error alert, Submit button, Back to sign in link button.
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Card | `<section class="admin-card auth-card">` | — | Container | Same `.auth-card` style as Sign In |
| Heading | `<h1>` | `Reset password` | Display-only | Same `h1` style |
| Subtitle | `<p class="muted">` | `Enter your owner email to receive a password reset link.` | Display-only | Same `.muted` style |
| Email label + input | `<label class="field">` > `<span>` + `<input>` | `Email` | Input | `type="email"`, `autocomplete="email"`, `required` (shares `v-model="email"` with Sign In) |
| Success alert | `<p v-if="authMessage" class="alert alert-ok">` | `If that email exists, a reset link has been sent.` | Display-only / Success | Bg `rgba(79, 192, 141, 0.14)`, border `rgba(79, 192, 141, 0.4)`, color `#8cebbd`, radius `10px`, padding `0.65rem 0.85rem`, `0.85rem` |
| Error alert | `<p v-if="authError" class="alert alert-error" role="alert">` | Dynamic `d.error` (429) or `Could not save changes. Check your connection and try again.` | Display-only / Error | Same `.alert-error` style |
| Submit button | `<button type="submit" class="btn-gold">` | `Send reset link` | Button | Same `.btn-gold` style; disabled while `authBusy` |
| Back button | `<button type="button" class="link-btn">` | `Back to sign in` | Navigation / Button | Same `.link-btn` style |

5. **Interactive Behavior:**
   - **Submit (`handlePasswordReset`):** POSTs `{ email: email.value.trim() }` to `/api/auth/forgot-password` with `cache: 'no-store'`.
     - HTTP 429: displays `d.error || t.value.toasts.failed` in `.alert-error`.
     - Any other response (including non-429 errors): sets `authMessage = t.value.resetSent` (prevents email enumeration).
   - **Back to sign in:** Sets `viewMode = 'login'`, clears `authError` and `authMessage`.
   - **Validation:** Native HTML5 `type="email"` and `required`.
6. **Responsive Behavior:** Same as Sign In (single column, `max-width: 28rem`, no breakpoints).
7. **Accessibility Notes:**
   - Label wraps input. Error has `role="alert"`. Success alert (`.alert-ok`) has **no** `role="status"` or `aria-live="polite"`.
8. **Animations / Transitions:** None on screen switch.
9. **Known Rough Edges:**
   - Fallback error string on HTTP 429 reuses `t.toasts.failed` ("Could not save changes..."), which is inaccurate for a password reset request.
   - No `try/catch` around `fetch` — a network failure will leave `authBusy` reset via `finally` without showing an error alert.
   - Submit button text does not change during `authBusy` (no "Sending…" state).

---

## Screen 3: 2FA Setup / Enroll (`viewMode === 'mfa-enroll'`)

1. **Name & Purpose:** Set up Two-Factor Auth (Required) — forces first-time owners with `aal1` and no verified TOTP factor to enroll an authenticator app.
2. **Entry Condition:** Authenticated (`session` exists), `aal !== 'aal2'`, and `supabase.auth.mfa.listFactors()` finds no `totp` factor with `status === 'verified'`.
3. **Full Layout (top to bottom):**
   - Centered card (`.admin-card.auth-card`)
     - Heading (`<h1>`)
     - Subtitle (`<p class="muted">`)
     - **Before QR generated (`!mfaQrCode`):** `<div class="stack">` with conditional error alert + "Generate QR code" button.
     - **After QR generated (`mfaQrCode`):** `<form class="stack">` with QR code box (`.qr-box` > `<img>`), manual setup key box (`.secret-box` > `<span>` + `<code>`), 6-digit code input, conditional error alert, Verify & Unlock submit button.
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Card | `<section class="admin-card auth-card">` | — | Container | Same `.auth-card` |
| Heading | `<h1>` | `Set up Two-Factor Auth (Required)` | Display-only | Same `h1` style |
| Subtitle | `<p class="muted">` | `Scan this QR code with Google Authenticator, Authy, or 1Password, then enter the 6-digit code.` | Display-only | Same `.muted` style |
| Start button | `<button type="button" class="btn-gold">` | `Generate QR code` | Button | Shown when `!mfaQrCode`. Disabled when `authBusy` |
| QR container | `<div class="qr-box">` | — | Display-only | Bg `#fffafa`, radius `12px`, padding `0.75rem`, `width: fit-content`, `margin: 0 auto` |
| QR image | `<img>` | `alt="TOTP QR Code"` | Display-only | `width: 180px`, `height: 180px`, `display: block` |
| Manual key box | `<p class="secret-box">` | `Manual setup key:` + `<code>{{ mfaSecret }}</code>` | Display-only | Flex column, gap `0.25rem`, centered, `word-break: break-all` |
| Code label + input | `<label class="field">` > `<span>` + `<input>` | `6-digit code` | Input | `type="text"`, `inputmode="numeric"`, `maxlength="8"`, `autocomplete="one-time-code"`, `required` |
| Error alert | `<p v-if="authError" class="alert alert-error" role="alert">` | Dynamic Supabase `error.message` | Display-only / Error | Same `.alert-error` |
| Submit button | `<button type="submit" class="btn-gold">` | `Verify & Unlock` / `Verifying…` | Button | Disabled when `authBusy` |

5. **Interactive Behavior:**
   - **Generate QR code (`startMfaEnroll`):** Calls `supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Warriors Gym Owner' })`. Stores `mfaFactorId`, `mfaQrCode`, `mfaSecret`. On error, shows `error.message`.
   - **Submit (`verifyTotp`):** Calls `supabase.auth.mfa.challengeAndVerify({ factorId, code: mfaCode.replace(/\s+/g, '') })`. On error, shows `error.message`. On success, clears `mfaCode`, `mfaQrCode`, `mfaSecret`, and calls `syncSessionState()` (which loads dashboard).
   - **Validation:** Native `required`, `maxlength="8"` (allows spaces when pasting/typing).
6. **Responsive Behavior:** Single column, `max-width: 28rem`. QR image fixed at `180px × 180px`.
7. **Accessibility Notes:**
   - Label wraps code input. Error has `role="alert"`. QR image has generic `alt="TOTP QR Code"`.
   - Manual key is plain `<code>` with no copy button or `aria-label`.
8. **Animations / Transitions:** None on state switch between pre-QR and post-QR.
9. **Known Rough Edges:**
   - No "copy key" button for manual setup key.
   - `mfaSecret` uses default browser `code` font size/style (inherits `tabular-nums slashed-zero` from global `style.css`).
   - Generate QR code button has no busy text change.

---

## Screen 4: 2FA Verification (`viewMode === 'mfa-verify'`)

1. **Name & Purpose:** Two-Factor Verification — prompts returning owners with an already-verified TOTP factor to enter their 6-digit code to upgrade the session from `aal1` to `aal2`.
2. **Entry Condition:** Authenticated (`session` exists), `aal !== 'aal2'`, and `listFactors()` returns a verified `totp` factor.
3. **Full Layout (top to bottom):**
   - Centered card (`.admin-card.auth-card`)
     - Heading (`<h1>`)
     - Subtitle (`<p class="muted">`)
     - `<form class="stack">`: 6-digit code input, conditional error alert, Verify & Unlock submit button.
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Card | `<section class="admin-card auth-card">` | — | Container | Same `.auth-card` |
| Heading | `<h1>` | `Two-Factor Verification` | Display-only | Same `h1` style |
| Subtitle | `<p class="muted">` | `Enter the 6-digit code from your authenticator app to unlock editing.` | Display-only | Same `.muted` style |
| Code label + input | `<label class="field">` > `<span>` + `<input>` | `6-digit code` | Input | `type="text"`, `inputmode="numeric"`, `maxlength="8"`, `autocomplete="one-time-code"`, `required` |
| Error alert | `<p v-if="authError" class="alert alert-error" role="alert">` | Dynamic Supabase `error.message` | Display-only / Error | Same `.alert-error` |
| Submit button | `<button type="submit" class="btn-gold">` | `Verify & Unlock` / `Verifying…` | Button | Disabled when `authBusy` |

5. **Interactive Behavior:** Same `verifyTotp()` handler as Screen 3. Strips whitespace from `mfaCode`, calls `supabase.auth.mfa.challengeAndVerify()`, routes via `syncSessionState()` to `dashboard` on success.
6. **Responsive Behavior:** Same as Sign In.
7. **Accessibility Notes:** Label wraps input; error has `role="alert"`.
8. **Animations / Transitions:** None.
9. **Known Rough Edges:**
   - No link or hint for "Lost your phone?" on this screen (that info only lives inside the Dashboard Help modal, which is unreachable before passing 2FA).
   - No auto-focus on the 6-digit code input.
   - Error alert displays raw English Supabase `error.message`.

---

## Dashboard Frame (`viewMode === 'dashboard'`)

1. **Name & Purpose:** Authenticated owner editing shell — shows security/save status badges, 4-tab switcher, active tab panel, and sticky bottom Save/Undo bar.
2. **Entry Condition:** `session` exists and `aal === 'aal2'`. Loads content (`GET /api/content?t=...`) and history (`GET /api/content/history`) in parallel.
3. **Full Layout (top to bottom):**
   - `<section class="dash">`:
     - Meta bar (`.dash-meta`): 2FA badge, Last saved pill, conditional Unsaved changes badge
     - Tab bar (`<nav class="tab-bar" role="tablist">`): 4 equal-width buttons (`Hours`, `Plans`, `Gym Info`, `Preview`)
     - `<Transition name="tab-panel" mode="out-in">` wrapping active tab content
     - Sticky bottom action bar (`.action-bar`): Undo button (left), Save changes button (right)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Dashboard wrapper | `<section class="dash">` | — | Container | Flex column, gap `0.95rem`, inside `.admin-main` (`width: min(56rem, 100%)`, `padding: 1.15rem 0.85rem`) |
| 2FA badge | `<span class="badge-aal2">` | `● 2FA VERIFIED` | Display-only | Bg `rgba(79, 192, 141, 0.14)`, color `#5ce0a0`, border `rgba(79, 192, 141, 0.4)`, radius `999px`, padding `0.25rem 0.65rem`, `0.72rem`, weight `700` |
| Last saved pill | `<span class="meta-pill">` | `Last saved: <formatted date \| Not saved yet>` | Display-only | Bg `var(--iron)` (`#12100d`), border `1px solid var(--slate)`, radius `999px`, padding `0.25rem 0.65rem`, `0.74rem`, color `var(--muted)` |
| Unsaved badge | `<span v-if="hasUnsavedChanges" class="badge-unsaved">` | `● Unsaved changes` | Display-only | Bg `rgba(255, 204, 3, 0.14)`, color `var(--gold)`, border `1px solid var(--gold-line)`, radius `999px`, padding `0.25rem 0.65rem`, `0.72rem`, weight `700` |
| Tab bar | `<nav class="tab-bar" role="tablist" aria-label="Dashboard sections">` | — | Navigation | CSS grid `repeat(4, minmax(0, 1fr))`, gap `0.35rem`, bg `var(--iron)`, border `1px solid var(--slate)`, radius `12px`, padding `0.28rem` |
| Tab buttons (×4) | `<button type="button" role="tab">` | `Hours`, `Plans`, `Gym Info`, `Preview` | Navigation / Tab | Transparent, color `var(--muted)`, radius `9px`, padding `0.55rem 0.2rem`, `0.8rem`, weight `700`. Active: bg `var(--gold)`, color `var(--obsidian)`. Tour highlight adds `.tour-ring` |
| Bottom action bar | `<div class="action-bar">` | — | Toolbar | `position: fixed`, `inset-inline: 0`, `bottom: 0`, flex space-between, gap `0.65rem`, padding `0.75rem 0.85rem calc(0.75rem + env(safe-area-inset-bottom))`, bg `rgba(18, 16, 13, 0.96)`, top border `1px solid var(--slate)`, `backdrop-filter: blur(12px)`, `z-index: 30` |
| Undo button | `<button type="button" class="btn-outline">` | `Undo last change` / `Restoring…` | Button | Transparent, color `var(--chalk)`, border `1px solid var(--slate)`, radius `10px`, padding `0.65rem 1rem`, `0.86rem`, weight `600`. Disabled when `undoBusy \|\| !historyList.length` |
| Save button | `<button type="button" class="btn-gold">` | `Save changes` / `Saving…` / `Saved ✓` | Button | Includes `.btn-spinner` (`0.9rem × 0.9rem`) when `saveBusy`. Turns green (`.is-saved`: bg `#4fc08d`, color `#070604`) for `2200ms` after save. Disabled when `saveBusy \|\| hasValidationErrors \|\| !isOnline` |

5. **Interactive Behavior:**
   - **Tab click:** Sets `activeTab = key`. Active tab panel transitions out/in (`tab-panel`). Unsaved draft state persists across tab switches.
   - **Undo button (`requestUndo`):** Opens confirmation dialog (`Undo the last saved change?`). On confirm, `performUndo()` POSTs encrypted `{ action: 'undo', ts: Date.now() }` to `/api/content/undo`, updates form & `lastSavedSnapshot`, shows `ok` toast, reloads history.
   - **Save button (`handleSave`):**
     - Guards: `!supabase || aal !== 'aal2'`, `!isOnline` (shows retryable offline toast), `hasValidationErrors` (shows error toast).
     - Shows persistent `info` toast (`Saving changes…`), fetches fresh session token, PUTs `encryptWritePayload(payloadForApi())` to `/api/content`.
     - 401: shows persistent `sessionExpired` error toast.
     - Non-OK / network error: shows retryable error toast (`8000ms`).
     - OK: hydrates form with response body, updates `lastSavedSnapshot`, `lastSavedData`, `lastUpdated`, sets `saveJustSucceeded = true` for `2200ms`, shows `ok` toast (`6500ms`), reloads history.
   - **Browser close/refresh (`beforeunload`):** Prompts native browser dialog when `hasUnsavedChanges` is true.
6. **Responsive Behavior:** Tab bar always stays 4 columns (`repeat(4, minmax(0, 1fr))`). Bottom action bar spans full viewport width. No breakpoints.
7. **Accessibility Notes:**
   - Tab bar has `role="tablist"`, hardcoded English `aria-label="Dashboard sections"`, buttons have `role="tab"` and `:aria-selected`. Missing `aria-controls` / `role="tabpanel"` / arrow-key roving tabindex.
   - `.tour-ring` adds `box-shadow: 0 0 0 2px var(--gold), 0 0 18px rgba(255, 204, 3, 0.38)`.
   - Save spinner has `aria-hidden="true"`.
8. **Animations / Transitions:**
   - Unsaved badge: Vue `<Transition name="fade">` (`opacity 180ms ease`).
   - Tab panel: Vue `<Transition name="tab-panel" mode="out-in">` (`opacity 180ms ease, transform 180ms ease`, enter/leave `translateY(6px)`).
   - Tab buttons: `background 180ms ease, color 180ms ease`.
   - Save button spinner: `@keyframes spin` (`0.7s linear infinite`).
   - Save button: `background 180ms ease, transform 150ms ease, opacity 150ms ease`.
9. **Known Rough Edges:**
   - **Disabled Save button tooltip/explanation missing:** when `hasValidationErrors` or `!isOnline`, Save is disabled silently with no inline summary telling the user which tab has an error (e.g., if they're on `Preview` or `Gym Info` while an error is on `Hours`).
   - `t.noHistory` exists in `adminTranslations.js` ("No previous version yet.") but is **never rendered** anywhere in `AdminApp.vue` — Undo is simply disabled with no message.
   - `contentLoading` ref is toggled in `loadContent()` but **never used in the template** — no loading skeleton or spinner when initial content is fetching.
   - `lastSavedSnapshot` compares `JSON.stringify(payloadForApi())`, which includes `womenClosed` indirectly via whether women slots exist, and may show false-positive/negative diffs if key ordering differs (mostly stable because `payloadForApi` rebuilds objects in fixed order).

---

## Screen 5: Hours Tab (`activeTab === 'hours'`)

1. **Name & Purpose:** Hours — edits daily opening slots for Men and Women across all 7 days (Saturday–Friday) and toggles group closures.
2. **Entry Condition:** Default tab (`activeTab = 'hours'`) upon entering the dashboard, or clicking the `Hours` tab.
3. **Full Layout (top to bottom):**
   - Stack (`.stack`, gap `0.8rem`) of 7 day cards (`.admin-card.day-card`), one per day in `form.hours`:
     - Day header (`.day-head`): Day name (`<h2>`) on left + `.toggle-group` with two checkboxes (`Men closed this day`, `Women closed this day`) on right
     - Hint line (`<p class="field-hint">`)
     - `<TransitionGroup name="row" tag="div" class="slots-list">` of slot rows (`.slot-wrap`):
       - `.slot-row`: 5-column grid `[<select> Group] [<input type="time"> Start] [–] [<input type="time"> End] [<button> ×]`
       - Conditional inline error (`<p class="field-error" role="alert">`) directly under the row
     - Conditional `+ Add slot` button (`.btn-outline-sm`)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Day card | `<div class="admin-card day-card">` | — | Container | `.admin-card` (`#191612`, border `var(--slate)`, radius `14px`, padding `1rem`), flex column gap `0.75rem` |
| Day heading | `<h2>` | `Saturday` .. `Friday` | Display-only | `var(--font-accent)`, `1.05rem`, `letter-spacing: 0.03em`, uppercase |
| Men closed toggle | `<label class="toggle">` > `<input type="checkbox">` + `<span>` | `Men closed this day` | Input | `0.8rem`, `var(--muted)`, `accent-color: var(--gold)`, gap `0.4rem` |
| Women closed toggle | `<label class="toggle">` > `<input type="checkbox">` + `<span>` | `Women closed this day` | Input | Same as above |
| Day hint | `<p class="field-hint">` | `Checking closed removes that group’s time slots for this day.` | Display-only | `0.78rem`, `var(--muted)`, `line-height: 1.4` |
| Slot row | `<div class="slot-row">` | — | Container | Grid `minmax(0, 1fr) minmax(0, 1fr) auto minmax(0, 1fr) auto`, gap `0.35rem`, `align-items: center`. Error state adds `.has-error` (`border-color: #e05a65` on inputs/selects) |
| Group select | `<select :aria-label="t.type">` | `Men` / `Women` | Input | Option disabled when that group's closed checkbox is checked |
| Start time | `<input type="time" :aria-label="t.start" required>` | `aria-label="Start"` | Input | Shared `input` styling (`0.92rem`, padding `0.62rem 0.7rem`, radius `10px`) |
| Separator | `<span class="sep" aria-hidden="true">` | `–` | Display-only | `var(--muted)` |
| End time | `<input type="time" :aria-label="t.end" required>` | `aria-label="End"` | Input | Same as Start time |
| Remove slot button | `<button type="button" class="btn-danger-sm" :aria-label="t.removeSlotAria">` | `×` (`aria-label="Remove time slot"`) | Button | Bg `rgba(224, 90, 101, 0.15)`, color `#ff9ba3`, border `rgba(224, 90, 101, 0.35)`, padding `0.4rem 0.6rem`, `0.82rem`, radius `10px` |
| Slot error | `<p class="field-error" role="alert">` | See validation below | Display-only / Error | `#ff9ba3`, `0.78rem`, weight `600` |
| Add slot button | `<button type="button" class="btn-outline-sm">` | `+ Add slot` | Button | Hidden when `day.slots.length >= 6` OR both Men and Women closed. `align-self: flex-start`, color `var(--gold)`, border `1px solid var(--gold-line)`, padding `0.4rem 0.75rem`, `0.8rem`, radius `10px` |

5. **Interactive Behavior:**
   - **Men/Women closed toggle:** Checking `menClosed` immediately filters out all slots with `type === 'men'` (no confirmation dialog!). Same for `womenClosed` (note: `womenClosed` is frontend-only and derived from `!slots.some(s => s.type === 'women')`).
   - **Add slot (`addSlot`):** Pushes `{ type: defaultType, start: '12:00', end: '16:00' }` where `defaultType` is `'women'` if `menClosed`, else `'men'`. Max 6 slots/day.
   - **Remove slot (`requestRemoveSlot`):** Opens confirmation dialog (`Remove this time slot?`, `danger: true`). On confirm, splices slot at `idx`.
   - **Validation (`slotErrors`, live computed):**
     - Missing/non-`HH:MM` start or end → `Enter both a start and end time.`
     - `end <= start` → `End time must be after start time.`
     - Overlaps any other valid slot on same day → `This time slot overlaps another slot on the same day.`
     - Appears immediately under the offending slot row.
6. **Responsive Behavior:** `.day-head` and `.toggle-group` wrap via flex-wrap. `.slot-row` uses 5 flexible `minmax(0, 1fr)` grid tracks — on very narrow phones (`320–360px`), time inputs + select may compress tightly. No media queries.
7. **Accessibility Notes:**
   - Slot inputs use `:aria-label` (no visible per-column headers).
   - Checkboxes wrapped in `<label>`.
   - Validation errors have `role="alert"`.
   - Remove button uses `:aria-label="t.removeSlotAria"`.
8. **Animations / Transitions:** Adding/removing slots uses Vue `<TransitionGroup name="row">` (`opacity 180ms ease, transform 180ms ease`, enter/leave `translateY(-4px)`).
9. **Known Rough Edges:**
   - `v-for` key is `` `${day.key}-${idx}` `` (index-based key). Removing a middle slot can cause subtle TransitionGroup mismatches or animation glitches.
   - Checking "Men closed" or "Women closed" deletes slots immediately with no confirmation, whereas deleting a single slot triggers a confirmation modal.
   - No empty-state text shown inside a day card when both groups are closed (just the hint line and no slots/button).
   - Overlap check checks all slots on the same day regardless of group (so Men and Women cannot overlap — intentional for separate sessions, though error message says "overlaps another slot on the same day").
   - Unchecking `womenClosed` doesn't automatically add a slot; if the owner forgets to add one and saves, `hydrateForm` sets `womenClosed` back to `true` after save.

---

## Screen 6: Plans Tab (`activeTab === 'plans'`)

1. **Name & Purpose:** Plans — edits one-time registration fee and membership plans (sessions/month, standard & student prices, Best Value flag).
2. **Entry Condition:** Clicking the `Plans` tab in the tab bar (or advancing the tour to step 2).
3. **Full Layout (top to bottom):**
   - Registration fee card (`.admin-card`)
     - Label + number input + hint + conditional inline error
   - `<TransitionGroup name="row" tag="div" class="stack">` of plan cards (`.admin-card.plan-card`):
     - Header (`.day-head`): Dynamic heading (`<sessions> Sessions / month`) + conditional `Remove` button
     - 3-column responsive grid (`.grid-3`): Sessions / month, Standard price, Student price (each with optional inline error)
     - Student price hint line
     - Footer (`.plan-foot`): Best value checkbox toggle + computed live summary (`Student savings` & `Student per session`)
   - Conditional `+ Add plan` button (`.btn-outline`)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Registration fee card | `<div class="admin-card">` | — | Container | Same `.admin-card` |
| Registration fee input | `<label class="field">` > `<input type="number">` | `Registration fee` | Input | `min="0"`, `max="100000"`, `step="50"`, `required`. Error adds `.input-error` (`border-color: #e05a65`) |
| Registration fee hint | `<span class="field-hint">` | `One-time fee in Algerian Dinars (DA), charged when a member subscribes.` | Display-only | `0.78rem`, `var(--muted)` |
| Plan card | `<div class="admin-card plan-card">` | — | Container | Same `.day-card` layout (flex column gap `0.75rem`) |
| Plan title | `<h2>` | `{plan.sessions \|\| 0} Sessions / month` | Display-only | `var(--font-accent)`, `1.05rem`, uppercase |
| Remove plan button | `<button type="button" class="btn-danger-sm">` | `Remove` | Button | Hidden when `form.plans.length <= 1`. Same `.btn-danger-sm` style |
| 3-column grid | `<div class="grid-3">` | — | Layout | `1fr` on mobile; `repeat(3, minmax(0, 1fr))` at `min-width: 38em` (`608px`), gap `0.65rem` |
| Sessions input | `<input type="number">` | `Sessions / month` | Input | `min="1"`, `max="100"`, `required` |
| Standard price input | `<input type="number">` | `Standard price` | Input | `min="1"`, `max="100000"`, `step="50"`, `required` |
| Student price input | `<input type="number">` | `Student price` | Input | `min="1"`, `max="100000"`, `step="50"`, `required` |
| Student hint | `<p class="field-hint">` | `Must be a positive number and less than or equal to the standard price.` | Display-only | `0.78rem`, `var(--muted)` |
| Best value toggle | `<label class="toggle">` > `<input type="checkbox">` | `Best value badge` | Input | Mutually exclusive radio-like behavior via `setBestValue(idx)` |
| Live math readout | `<span class="muted tabular">` | `Student savings: X DA · Student per session: ≈ Y DA` | Display-only | `0.88rem`, `var(--muted)`, `font-variant-numeric: tabular-nums slashed-zero` |
| Add plan button | `<button type="button" class="btn-outline">` | `+ Add plan` | Button | Hidden when `form.plans.length >= 6` |

5. **Interactive Behavior:**
   - **Add plan (`addPlan`):** Appends `{ id: 'plan-<base36 ts>', sessions: 20, standard: 4000, student: 3500, bestValue: false }`. Max 6 plans.
   - **Remove plan (`requestRemovePlan`):** Only active when `plans.length > 1`. Opens confirmation dialog (`Remove this plan?`, `danger: true`).
   - **Best value checkbox (`setBestValue`):** Toggles selected plan's `bestValue` and sets all other plans' `bestValue = false`.
   - **Validation (`feeError`, `planErrors`, live computed):**
     - Fee empty/null/NaN/`< 0` → `Registration fee cannot be empty or negative.`
     - Sessions non-integer or `< 1` or `> 100` → `Enter a whole number of sessions between 1 and 100.`
     - Standard price empty/null/NaN/`<= 0` → `Enter a positive price greater than 0.`
     - Student price empty/null/NaN/`<= 0` → `Enter a positive price greater than 0.`
     - Student price `> standard` → `Student price cannot be higher than the standard price.`
6. **Responsive Behavior:** `.grid-3` is the **only** breakpoint in `AdminApp.vue` CSS: `@media (min-width: 38em)` switches from 1 column to 3 equal columns. `.plan-foot` wraps via `flex-wrap`.
7. **Accessibility Notes:**
   - All inputs wrapped in `<label class="field">`.
   - Validation errors use `role="alert"`.
   - Best value control behaves like a mutually exclusive radio/toggle group, yet uses `<input type="checkbox">` (minor semantic mismatch).
8. **Animations / Transitions:** Plan cards use Vue `<TransitionGroup name="row">` (`opacity 180ms ease, transform 180ms ease`, `translateY(-4px)`), keyed by `plan.id`.
9. **Known Rough Edges:**
   - `max="100000"` HTML attribute exists on fee and prices, but JS validation (`feeError`, `planErrors`) does not check `> 100000`.
   - No unit label (`DA`) inside or next to the numeric price/fee inputs (only in the hint below).
   - No `<input>` `aria-invalid` or `aria-describedby` linking inputs to their hint/error spans.

---

## Screen 7: Gym Info Tab (`activeTab === 'info'`)

1. **Name & Purpose:** Gym Info — edits multilingual address and nearby landmark (`EN` / `FR` / `AR`), phone display/link, WhatsApp, Google Maps, and social links.
2. **Entry Condition:** Clicking the `Gym Info` tab (or advancing tour to step 3).
3. **Full Layout (top to bottom):**
   - Stack (`.stack`) of 3 `.admin-card.stack` cards:
     - Card 1: `Address (all 3 languages)` — hint + 3 text inputs (`English`, `French`, `Arabic` with `dir="rtl"`)
     - Card 2: `Nearby landmark (all 3 languages)` — hint + 3 text inputs (`English`, `French`, `Arabic` with `dir="rtl"`)
     - Card 3: Contact & Links — 7 fields (`Phone display`, `Phone call link` + hint, `WhatsApp link` + hint, `Google Maps link`, `Instagram link`, `Facebook link`, `YouTube link`)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Card 1 heading | `<h2>` | `Address (all 3 languages)` | Display-only | Same `h2` style |
| Translatable hint | `<p class="field-hint">` | `Fill in all 3 languages so visitors see the right text in EN, FR, and AR.` | Display-only | `0.78rem`, `var(--muted)` |
| Address inputs (×3) | `<input type="text" maxlength="240" required>` | `English`, `French`, `Arabic` | Input | Arabic input sets `dir="rtl"` |
| Card 2 heading | `<h2>` | `Nearby landmark (all 3 languages)` | Display-only | Same `h2` style |
| Landmark inputs (×3) | `<input type="text" maxlength="240" required>` | `English`, `French`, `Arabic` | Input | Arabic input sets `dir="rtl"` |
| Phone display | `<input type="tel" maxlength="30" required>` | `Phone display` | Input | Shared `input` styling |
| Phone call link | `<input type="text" maxlength="25" placeholder="tel:+213559383787" required>` | `Phone call link` | Input | Hint below: `Use tel: followed by the country code and digits only (e.g. tel:+213559383787).` |
| WhatsApp link | `<input type="url" maxlength="500" placeholder="Optional — leave empty or use https://">` | `WhatsApp link` | Input | Hint below: `Leave empty to hide/fall back, or paste a full https:// link.` |
| Google Maps link | `<input type="url" maxlength="500" placeholder="Optional — leave empty or use https://">` | `Google Maps link` | Input | No hint below |
| Instagram link | `<input type="url" maxlength="500" placeholder="Optional — leave empty or use https://">` | `Instagram link` | Input | No hint below |
| Facebook link | `<input type="url" maxlength="500" placeholder="Optional — leave empty or use https://">` | `Facebook link` | Input | No hint below |
| YouTube link | `<input type="url" maxlength="500" placeholder="Optional — leave empty or use https://">` | `YouTube link` | Input | No hint below |

5. **Interactive Behavior:** Direct two-way `v-model` binding to `form.gymInfo.*`. **No client-side JS validation** runs on Gym Info fields (`hasValidationErrors` only checks `feeError`, `slotErrors`, and `planErrors`). Because Save is a `<button type="button">` outside any `<form>`, browser HTML5 `required`/`type="url"` validation is **also bypassed**.
6. **Responsive Behavior:** Single column stacked cards; no breakpoints.
7. **Accessibility Notes:** All inputs wrapped in `<label class="field">`. Arabic fields explicitly set `dir="rtl"`.
8. **Animations / Transitions:** None inside the tab itself (tab-level `tab-panel` transition only).
9. **Known Rough Edges:**
   - **No active validation** on Gym Info: Save button is not inside a `<form>`, so `required` and `type="url"` never trigger on save; invalid URLs or empty required fields only fail server-side after clicking Save.
   - Card 3 has no `<h2>` heading (unlike Cards 1 and 2).
   - `phoneHref` placeholder is hardcoded to a real-looking phone number (`tel:+213559383787`).
   - `httpsOptional` hint only appears under WhatsApp link, not under Maps/Instagram/Facebook/YouTube.

---

## Screen 8: Preview Tab (`activeTab === 'preview'`)

1. **Name & Purpose:** Preview before saving — displays a diff (`old → new`) of every changed value versus the last saved state, plus a full read-only snapshot of Hours, Plans, and Gym Info.
2. **Entry Condition:** Clicking the `Preview` tab (or advancing tour to step 4).
3. **Full Layout (top to bottom):**
   - Single `.admin-card.stack`:
     - Heading (`<h2>`) + subtitle (`<p class="muted">`)
     - Diff box (`.diff-box`) when `previewDiffs.length > 0`, **OR** green alert (`.alert.alert-ok`) when no changes exist
     - Hours summary block (`.preview-block`) with `<h3>` + 7 rows of color-coded pill tags
     - Plans summary block (`.preview-block`) with `<h3>` + registration fee line + plan rows
     - Gym Info summary block (`.preview-block`) with `<h3>` + Phone display, Address (current UI lang), Landmark (current UI lang)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Card | `<div class="admin-card stack">` | — | Container | Same `.admin-card` |
| Heading | `<h2>` | `Preview before saving` | Display-only | Same `h2` style |
| Subtitle | `<p class="muted">` | `Changed values are highlighted below (old → new). Review before publishing.` | Display-only | Same `.muted` style |
| Diff box | `<div v-if="previewDiffs.length" class="diff-box">` | — | Display-only | Bg `rgba(255, 204, 3, 0.06)`, border `1px solid var(--gold-line)`, radius `12px`, padding `0.75rem`, flex column gap `0.6rem` |
| Diff row | `<div class="diff-row">` | `{label}` / `{oldVal} → {newVal}` | Display-only | `0.85rem`; `.diff-old` `#ff9ba3` line-through; `.diff-arrow` `var(--gold)` weight `700`; `.diff-new` `#8cebbd` weight `600` |
| No-changes alert | `<p v-else class="alert alert-ok">` | `No changes compared to the last saved version.` | Display-only / Empty state | Same `.alert-ok` style |
| Section heading | `<h3>` | `Hours`, `Plans`, `Gym Info` | Display-only | `0.84rem`, color `var(--gold)`, uppercase, `letter-spacing: 0.07em`, inherits `var(--font-display)` |
| Men slot tag | `<span class="tag-men">` | `Men HH:MM–HH:MM` | Display-only | Bg `rgba(94, 179, 255, 0.15)`, color `#5eb3ff`, radius `999px`, padding `0.15rem 0.5rem`, `0.75rem` |
| Women slot tag | `<span class="tag-women">` | `Women HH:MM–HH:MM` | Display-only | Bg `rgba(255, 138, 192, 0.15)`, color `#ff8ac0`, radius `999px`, padding `0.15rem 0.5rem`, `0.75rem` |
| Closed tag | `<span class="tag-closed">` | `Men: Closed` / `Women: Closed` | Display-only | Bg `rgba(224, 90, 101, 0.15)`, color `#ff8e97`, radius `999px`, padding `0.15rem 0.5rem`, `0.75rem` |
| Preview fee | `<p class="preview-fee tabular">` | `Registration fee: X DA` | Display-only | `0.9rem`, color `var(--gold)` |
| Preview plan row | `<div class="preview-row">` | `{sessions} Sessions / month [★]` / `Standard price: X DA · Student price: Y DA` | Display-only | `0.86rem`, flex-wrap space-between, gap `0.4rem` |
| Gym Info lines | `<p>` | `Phone display:`, `Address (all 3 languages):`, `Nearby landmark (all 3 languages):` | Display-only | Only shows `address[lang]` and `landmark[lang]` (not all 3 languages) |

5. **Interactive Behavior:** Read-only. Saving happens via the persistent bottom `.action-bar`.
6. **Responsive Behavior:** `.preview-row`, `.preview-tags`, `.diff-vals` all use `flex-wrap: wrap`. No breakpoints.
7. **Accessibility Notes:**
   - Arrows use `aria-hidden="true"`.
   - Diff old/new uses strikethrough in addition to red/green color (good for color-blind users).
   - No `role="status"` on the "no changes" state.
8. **Animations / Transitions:** Tab-level `tab-panel` transition only.
9. **Known Rough Edges:**
   - Preview Gym Info labels reuse `t.addressTitle` ("Address (all 3 languages)") and `t.landmarkTitle` ("Nearby landmark (all 3 languages)") even though only the single current UI language value is shown.
   - Preview Gym Info omits `phoneHref`, `whatsappHref`, `mapsUrl`, `instagramUrl`, `facebookUrl`, and `youtubeUrl` (though changes to them *do* appear in the diff box above).
   - Plan diff label uses `${t.tabs.plans} #${i + 1}` ("Plans #1") instead of singular "Plan #1".
   - Diff arrow is hardcoded `→` even in Arabic RTL mode (though `adminTranslations.ar` uses `←` in `previewNote`).

---

## Component 9: Toast / Notification Stack (`.toast-region`)

1. **Name & Purpose:** Toast notifications — transient and persistent feedback for saving, save success/failure, undo, offline status, session expiration, and API fallback.
2. **Entry Condition:** Any call to `pushToast({ type, message, retryable, duration })`.
3. **Full Layout:** Fixed top-center stack beneath the header (`top: 4.5rem`, `inset-inline: 0.75rem`, `z-index: 50`), each toast displays message text on the left and optional `Retry` button + `×` dismiss button on the right.
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Region | `<div class="toast-region" aria-live="polite" aria-atomic="true">` | — | Live region | `pointer-events: none`, flex column centered, gap `0.5rem` |
| Toast item | `<div class="toast-item" :class="toast-${item.type}" role="status">` | Dynamic message | Status | `pointer-events: auto`, `width: min(30rem, 100%)`, padding `0.75rem 0.9rem`, radius `12px`, `0.85rem`, shadow `0 12px 30px rgba(0, 0, 0, 0.45)` |
| — `toast-ok` | Modifier | Saved / Undone | Status | Border `rgba(79, 192, 141, 0.55)`, bg `#102018`, color `#a9f2cf` |
| — `toast-error` | Modifier | Failed / Offline / Expired / Fallback / Validation | Status | Border `rgba(224, 90, 101, 0.55)`, bg `#231215`, color `#ffb1b8` |
| — `toast-info` | Modifier | Saving changes… | Status | Border `var(--gold-line)`, bg `#1d190e`, color `var(--chalk)` |
| Retry button | `<button v-if="item.retryable" class="toast-btn">` | `Retry` | Button | Bg `var(--gold)`, color `var(--obsidian)`, radius `7px`, padding `0.28rem 0.6rem`, `0.76rem`, weight `700` |
| Dismiss button | `<button class="toast-close" :aria-label="t.close">` | `×` (`aria-label="Close"`) | Button | Transparent, `1.15rem`, `line-height: 1`, padding `0.1rem 0.25rem` |

5. **Interactive Behavior & Durations:**
   - Default duration `4500ms`. Auto-dismisses when `duration > 0`.
   - `Saving changes…` (`info`, `duration: 0`) — dismissed programmatically when save resolves.
   - `Changes saved...` (`ok`, `duration: 6500`).
   - `Previous version restored...` (`ok`, `duration: 6500`).
   - `Could not save changes...` (`error`, `retryable: true`, `duration: 8000` on save; `6000` non-retryable on undo).
   - `Your session expired...` (`error`, `duration: 0` — persistent until dismissed).
   - `You are offline...` (`error`, `duration: 6000`; `retryable: true` only when triggered from `handleSave`).
   - `Could not reach the API — loaded default values.` (`error`, `duration: 6000`).
   - Clicking `Retry` dismisses that toast and calls `handleSave()`.
6. **Responsive Behavior:** `width: min(30rem, 100%)` with `inset-inline: 0.75rem`.
7. **Accessibility Notes:** Uses `aria-live="polite"`, `aria-atomic="true"`, `role="status"`. Error toasts don't escalate to `role="alert"` / `aria-live="assertive"`.
8. **Animations / Transitions:** Vue `<TransitionGroup name="toast">` — `opacity 200ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1)`, enter/leave `translateY(-10px)`.
9. **Known Rough Edges:**
   - `Retry` button always calls `handleSave()` even if another retryable operation were added later.
   - `top: 4.5rem` is hardcoded; if `.admin-header` wraps to two lines on narrow phones, toasts can overlap the bottom row of header buttons.
   - `sessionExpired` toast stays visible indefinitely without redirecting to `login` or providing a "Sign in" action button.

---

## Component 10: Confirmation Dialog Modal (`confirmDialog`)

1. **Name & Purpose:** Confirmation modal — guards destructive or unsaved-loss actions (remove time slot, remove plan, undo last saved change, leave site with unsaved changes, sign out with unsaved changes).
2. **Entry Condition:** `confirmDialog.value` is set to `{ title, body, danger?, onConfirm }`.
3. **Full Layout (top to bottom):**
   - Full-screen backdrop (`.modal-backdrop`)
     - Centered card (`.modal-card`)
       - Title (`<h2>`)
       - Body (`<p class="muted">`)
       - Action row (`.modal-actions`): `Cancel` button (`.btn-outline`) + `Confirm` button (`.btn-danger-solid` if `danger`, else `.btn-gold`)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Backdrop | `<div class="modal-backdrop" role="dialog" aria-modal="true" :aria-label="confirmDialog.title">` | — | Dialog | `position: fixed; inset: 0`, bg `rgba(7, 6, 4, 0.76)`, CSS grid `place-items: center`, padding `1rem`, `z-index: 60` |
| Card | `<div class="modal-card">` | — | Container | `width: min(26rem, 100%)`, bg `var(--iron-elevated)`, border `1px solid var(--slate)`, radius `16px`, padding `1.2rem`, flex column gap `0.85rem` |
| Title | `<h2>` | Dynamic (e.g. `Remove this time slot?`) | Display-only | Same `h2` style |
| Body | `<p class="muted">` | Dynamic explanation | Display-only | Same `.muted` style |
| Cancel button | `<button type="button" class="btn-outline">` | `Cancel` | Button | Same `.btn-outline` |
| Confirm button | `<button type="button">` | `Confirm` | Button | `.btn-danger-solid` (`#e05a65` bg, `#fffafa` text, `0.88rem`) when `danger: true`; `.btn-gold` when `danger: false` (Undo) |

5. **Interactive Behavior:**
   - Click backdrop (`@click.self`), click `Cancel`, or press `Escape` → closes modal without running action.
   - Click `Confirm` → closes modal and runs `onConfirm()`.
6. **Responsive Behavior:** `width: min(26rem, 100%)` with `1rem` backdrop padding.
7. **Accessibility Notes:**
   - Has `role="dialog"`, `aria-modal="true"`, `:aria-label="confirmDialog.title"`.
   - **No focus trap** and **no focus restoration** to the triggering element on close.
8. **Animations / Transitions:** Vue `<Transition name="modal">` — `opacity 180ms ease`.
9. **Known Rough Edges:** Confirm button always says generic `"Confirm"` rather than action-specific verbs (`"Remove"`, `"Restore"`, `"Discard & leave"`, `"Sign out"`).

---

## Component 11: Help / Guide Panel Modal (`helpOpen`)

1. **Name & Purpose:** Dashboard Help modal — answers 4 common owner FAQs and provides a button to replay the first-visit quick tour.
2. **Entry Condition:** User clicks `Help` button in `.admin-header` (available only when `viewMode === 'dashboard'`).
3. **Full Layout (top to bottom):**
   - Full-screen backdrop (`.modal-backdrop`)
     - Scrollable card (`.modal-card.help-card`):
       - Header row (`.day-head`): `Dashboard Help` (`<h2>`) + `Close` button (`.btn-ghost`)
       - FAQ list (`.help-list`): 4 `<article class="help-item">` blocks, each with question (`<h3>`) and answer (`<p class="muted">`)
       - `Replay quick tour` button (`.btn-gold`)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Backdrop | `<div class="modal-backdrop" role="dialog" aria-modal="true" :aria-label="t.help.title">` | — | Dialog | Same `.modal-backdrop` |
| Card | `<div class="modal-card help-card">` | — | Container | `width: min(32rem, 100%)`, `max-height: 85svh`, `overflow-y: auto` |
| Title | `<h2>` | `Dashboard Help` | Display-only | Same `h2` style |
| Close button | `<button type="button" class="btn-ghost">` | `Close` | Button | Same `.btn-ghost` |
| FAQ items (×4) | `<article class="help-item">` | Price / Hours / Undo / Lost authenticator phone | Display-only | Top border `1px solid var(--slate)`, padding-top `0.65rem`, gap `0.25rem` |
| FAQ question | `<h3>` | e.g. `How do I change a price?` | Display-only | `0.84rem`, color `var(--gold)`, uppercase, `letter-spacing: 0.07em` |
| Replay button | `<button type="button" class="btn-gold">` | `Replay quick tour` | Button | Full-width in flex column |

5. **Interactive Behavior:**
   - Click backdrop, `Close`, or press `Escape` → closes modal.
   - Click `Replay quick tour` → sets `helpOpen = false`, `tourStep = 0`, `tourOpen = true`.
6. **Responsive Behavior:** `max-height: 85svh` with internal scroll; `width: min(32rem, 100%)`.
7. **Accessibility Notes:** Has `role="dialog"`, `aria-modal="true"`, `:aria-label`. No focus trap or focus restoration.
8. **Animations / Transitions:** Vue `<Transition name="modal">` — `opacity 180ms ease`.
9. **Known Rough Edges:** Help button is hidden on `mfa-verify` / `mfa-enroll`, yet one FAQ item specifically explains what to do if the owner loses their authenticator phone.

---

## Component 12: First-Visit Quick Tour Card (`tourOpen`)

1. **Name & Purpose:** Floating 6-step onboarding card that guides a first-time owner through `Hours` → `Plans` → `Gym Info` → `Preview` → `Save` → `Undo`.
2. **Entry Condition:** Automatically opens on first dashboard load when `!localStorage.getItem('warriors_admin_tour_done')`, or manually via `Replay quick tour` in the Help modal.
3. **Full Layout (top to bottom):**
   - Floating `<aside class="tour-card">` positioned just above the bottom `.action-bar`:
     - Header (`.tour-head`): `Step X of 6` (`.tour-step`) + `Skip tour` (`.link-btn`)
     - Step title (`<h3>`)
     - Step body (`<p class="muted">`)
     - Actions (`.tour-actions`): `Back` (`.btn-ghost`) + `Next` / `Finish` (`.btn-gold`)
4. **Element Inventory:**

| Element | Tag / Component | EN Text / Label | Role | Current Styling Notes |
| --- | --- | --- | --- | --- |
| Card | `<aside class="tour-card" role="dialog" aria-label="Quick tour">` | — | Dialog / Card | `position: fixed`, `inset-inline: 0.85rem`, `bottom: calc(4.85rem + env(safe-area-inset-bottom))`, `max-width: 24rem`, centered, bg `#1d190e`, border `1px solid var(--gold)`, radius `14px`, padding `0.95rem 1rem`, shadow `0 14px 36px rgba(0, 0, 0, 0.55)`, `z-index: 45` |
| Step counter | `<span class="tour-step">` | `Step {current} of {total}` | Display-only | `0.72rem`, weight `700`, color `var(--gold)`, uppercase, `letter-spacing: 0.06em` |
| Skip button | `<button type="button" class="link-btn">` | `Skip tour` | Button | Same `.link-btn` |
| Title | `<h3>` | `Hours` / `Plans & Prices` / `Gym Info` / `Preview` / `Save Changes` / `Undo` | Display-only | Same `h3` style |
| Body | `<p class="muted">` | Step guidance text | Display-only | Same `.muted` style |
| Back button | `<button type="button" class="btn-ghost">` | `Back` | Button | Disabled when `tourStep === 0` |
| Next / Finish | `<button type="button" class="btn-gold">` | `Next` / `Finish` | Button | Switches label on last step |

5. **Interactive Behavior:**
   - `Next` / `Back` change `tourStep` and automatically switch `activeTab` when the step targets `hours`, `plans`, `info`, or `preview`. Target tab or action button receives `.tour-ring`.
   - `Skip tour`, `Finish`, or `Escape` closes the card and persists `localStorage.setItem('warriors_admin_tour_done', '1')`.
6. **Responsive Behavior:** `max-width: 24rem`, centered horizontally with `0.85rem` inline margins above the fixed bottom bar.
7. **Accessibility Notes:** `role="dialog"` with hardcoded English `aria-label="Quick tour"`. No `aria-modal` (non-blocking card).
8. **Animations / Transitions:** Vue `<Transition name="tour">` — `opacity 200ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1)`, enter/leave `translateY(12px)`.
9. **Known Rough Edges:**
   - `tour-card` only automatically switches tabs on `nextTourStep` / `prevTourStep`; when `replayTour()` sets `tourStep = 0`, it does **not** switch `activeTab` back to `'hours'`, so step 1 ("Hours") can highlight the `Hours` tab while another tab is still displayed.
   - `aria-label="Quick tour"` is hardcoded in English.

---

## Screen 13: Error & Empty States

| State | Entry Condition | Visible UI / Copy (EN) | Notes / Behavior |
| --- | --- | --- | --- |
| Supabase config missing | `!isSupabaseConfigured` (missing `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY`) | `.admin-card.auth-card`: `Supabase is not configured yet` + env var instruction | Blocks all auth flows |
| Auth loading | `isSupabaseConfigured && authLoading` | `.admin-card.auth-card`: `<p class="muted">…</p>` | Literal ellipsis character only — no spinner or accessible label |
| API fallback on load | `GET /api/content` throws or returns non-OK | Hydrates `DEFAULT_CONTENT`, shows `toast-error` (`Could not reach the API — loaded default values.`, `6000ms`) | User may not realize defaults are shown once toast disappears |
| Offline | `navigator.onLine === false` or `offline` event | Shows `toast-error` (`You are offline. Reconnect to save or undo changes.`, `6000ms`); disables Save button | Undo button is NOT disabled while offline (only shows toast if clicked) |
| Session expired (401) | `GET /api/content/history`, `PUT /api/content`, `POST /api/content/undo`, or missing token in `handleSave` | Persistent `toast-error` (`Your session expired. Please sign in again to continue.`, `duration: 0`) | Does NOT redirect to `login` view automatically |
| Empty preview diff | `previewDiffs.length === 0` | Green `.alert.alert-ok`: `No changes compared to the last saved version.` | Shown inside Preview tab |
| Empty history | `historyList.length === 0` | Undo button in `.action-bar` is disabled (`opacity: 0.48`) | `t.noHistory` exists in translations but is not displayed |
| Never saved | `!lastUpdated` or invalid date | Meta pill shows `Last saved: Not saved yet` | Always visible in `.dash-meta` |
| Closed day (no slots) | `menClosed && womenClosed` | Only `.field-hint` remains in day card; `+ Add slot` button hidden | No explicit "Closed all day" empty-state message |
| Inline field errors | Invalid slot time/overlap, negative/empty fee, invalid plan sessions/price/student > standard | `.field-error` with `role="alert"` directly under field/row + `#e05a65` border | Blocks Save button; triggers toast if Save invoked programmatically |

---

## Navigation & State Flow Diagram

```mermaid
flowchart TD
    Start["/admin route loaded"] --> ConfigCheck{"isSupabaseConfigured?"}
    ConfigCheck -- "No" --> ConfigMissing["Config Missing Card"]
    ConfigCheck -- "Yes" --> AuthLoad["Auth Loading ('…')"]
    AuthLoad --> SessionCheck{"session exists?"}

    SessionCheck -- "No" --> Login["Sign In (login)"]
    Login -- "Forgot password?" --> Reset["Password Reset (reset)"]
    Reset -- "Back to sign in" --> Login
    Reset -- "POST /api/auth/forgot-password" --> ResetMsg["Success Alert / 429 Error"]
    Login -- "signInWithPassword OK" --> AALCheck{"aal === 'aal2'?"}

    SessionCheck -- "Yes" --> AALCheck
    AALCheck -- "No" --> FactorCheck{"Verified TOTP factor?"}
    FactorCheck -- "No" --> MfaEnroll["2FA Setup (mfa-enroll)"]
    MfaEnroll -- "Generate QR code" --> MfaQr["QR + Manual Key + Code Input"]
    MfaQr -- "challengeAndVerify OK" --> AALCheck
    FactorCheck -- "Yes" --> MfaVerify["2FA Verification (mfa-verify)"]
    MfaVerify -- "challengeAndVerify OK" --> AALCheck

    AALCheck -- "Yes" --> Dashboard["Dashboard Shell (aal2)"]
    Dashboard --> LoadData["GET /api/content + GET /api/content/history"]
    LoadData -- "API error" --> FallbackToast["Toast: loaded default values"]
    LoadData -- "401 history" --> ExpiredToast["Toast: session expired (persistent)"]
    Dashboard -. "First visit (no TOUR_KEY)" .-> Tour["Quick Tour Card (6 steps)"]

    Dashboard --> HoursTab["Tab: Hours"]
    Dashboard --> PlansTab["Tab: Plans"]
    Dashboard --> InfoTab["Tab: Gym Info"]
    Dashboard --> PreviewTab["Tab: Preview (old → new diff)"]

    HoursTab <--> PlansTab
    PlansTab <--> InfoTab
    InfoTab <--> PreviewTab
    PreviewTab <--> HoursTab

    HoursTab -- "Remove slot" --> ConfirmDlg["Confirm Dialog Modal"]
    PlansTab -- "Remove plan" --> ConfirmDlg
    Dashboard -- "Undo last change" --> ConfirmDlg
    ConfirmDlg -- "Confirm Undo" --> UndoApi["POST /api/content/undo"]
    UndoApi -- "200 OK" --> ToastOk["Toast: ok (6500ms)"]
    UndoApi -- "401" --> ExpiredToast
    UndoApi -- "Error" --> ToastErr["Toast: error (6000ms)"]

    Dashboard -- "Save changes" --> SaveGuard{"Online & valid?"}
    SaveGuard -- "No" --> ToastErr
    SaveGuard -- "Yes" --> SaveToast["Toast: Saving… (persistent)"]
    SaveToast --> SaveApi["PUT /api/content (encrypted)"]
    SaveApi -- "200 OK" --> SavedState["Saved ✓ btn (2.2s) + Toast: ok (6.5s) + reload history"]
    SaveApi -- "401" --> ExpiredToast
    SaveApi -- "Error / offline" --> RetryToast["Toast: error + Retry btn (8s)"]
    RetryToast -- "Retry" --> SaveGuard
    SavedState --> Dashboard

    Dashboard -- "Help btn" --> HelpModal["Help / Guide Modal"]
    HelpModal -- "Replay quick tour" --> Tour

    Dashboard -- "Back to website" --> LeaveCheck{"Unsaved changes?"}
    LeaveCheck -- "No" --> PublicSite["Redirect to /"]
    LeaveCheck -- "Yes" --> ConfirmLeave["Confirm: Discard unsaved?"]
    ConfirmLeave -- "Confirm" --> PublicSite

    Dashboard -- "Sign out" --> LogoutCheck{"Unsaved changes?"}
    LogoutCheck -- "No" --> SignOut["supabase.auth.signOut()"]
    LogoutCheck -- "Yes" --> ConfirmLogout["Confirm: Sign out unsaved?"]
    ConfirmLogout -- "Confirm" --> SignOut
    SignOut --> Login
```

---

## Design Token & Style Inventory (`website/src/admin/AdminApp.vue` + `:root`)

### Colors

| Token / Literal | Resolved Value | Used For |
| --- | --- | --- |
| `var(--obsidian)` | `#070604` | Shell bg, input/select bg, active lang/tab/gold button text |
| `var(--iron)` | `#12100d` | `.meta-pill` bg, `.tab-bar` bg |
| `var(--iron-elevated)` | `#191612` | `.admin-card`, `.modal-card`, `.toast-item` default bg |
| `var(--slate)` | `#2b2720` | Borders across header, cards, inputs, modals, pills, dividers |
| `var(--chalk)` | `#fffafa` | Primary text, ghost/outline button text, info toast text |
| `var(--muted)` | `#b5afa2` | Subtitles, hints, labels, separators, inactive tabs/lang buttons |
| `var(--gold)` | `#ffcc03` | Primary button bg, active tab/lang bg, `h3`, focus outline, links, diff arrow, tour border/ring, unsaved text |
| `var(--gold-line)` | `rgba(255, 204, 3, 0.4)` | Unsaved badge border, diff-box border, `.btn-outline-sm` border, info toast border |
| `rgba(18, 16, 13, 0.94)` | — | `.admin-header` translucent bg |
| `rgba(18, 16, 13, 0.96)` | — | `.action-bar` translucent bg |
| `rgba(7, 6, 4, 0.76)` | — | `.modal-backdrop` bg |
| `rgba(7, 6, 4, 0.25)` | — | `.btn-spinner` ring track |
| `rgba(255, 204, 3, 0.06)` | — | `.diff-box` bg |
| `rgba(255, 204, 3, 0.14)` | — | `.badge-unsaved` bg |
| `rgba(255, 204, 3, 0.38)` | — | `.tour-ring` outer glow |
| `#1d190e` | — | `.toast-info` bg, `.tour-card` bg |
| `#4fc08d` | — | `.btn-gold.is-saved` bg |
| `#5ce0a0` | — | `.badge-aal2` text |
| `#8cebbd` | — | `.diff-new` text, `.alert-ok` text |
| `#a9f2cf` | — | `.toast-ok` text |
| `#102018` | — | `.toast-ok` bg |
| `rgba(79, 192, 141, 0.14)` | — | `.badge-aal2` bg, `.alert-ok` bg |
| `rgba(79, 192, 141, 0.4)` | — | `.badge-aal2` border, `.alert-ok` border |
| `rgba(79, 192, 141, 0.55)` | — | `.toast-ok` border |
| `#e05a65` | — | `.input-error` border, `.btn-danger-solid` bg |
| `#ff9ba3` | — | `.field-error`, `.diff-old`, `.alert-error`, `.btn-danger-sm` text |
| `#ff8e97` | — | `.tag-closed` text |
| `#ffb1b8` | — | `.toast-error` text |
| `#231215` | — | `.toast-error` bg |
| `rgba(224, 90, 101, 0.14)` | — | `.alert-error` bg |
| `rgba(224, 90, 101, 0.15)` | — | `.tag-closed` bg, `.btn-danger-sm` bg |
| `rgba(224, 90, 101, 0.35)` | — | `.btn-danger-sm` border |
| `rgba(224, 90, 101, 0.4)` | — | `.alert-error` border |
| `rgba(224, 90, 101, 0.55)` | — | `.toast-error` border |
| `#5eb3ff` / `rgba(94, 179, 255, 0.15)` | — | `.tag-men` text / bg |
| `#ff8ac0` / `rgba(255, 138, 192, 0.15)` | — | `.tag-women` text / bg |
| `#fffafa` | — | `.qr-box` bg, `.btn-danger-solid` text |
| `#070604` | — | `.btn-gold.is-saved` text, `.btn-spinner` top arc |
| `rgba(0, 0, 0, 0.45)` | — | `.toast-item` box shadow |
| `rgba(0, 0, 0, 0.55)` | — | `.tour-card` box shadow |

### Font Families & Sizes

| Property | Value | Used For |
| --- | --- | --- |
| `--font-display` | `'Bebas Neue', 'Barlow Condensed', sans-serif` | `h1`, `h3` (inherited), `.admin-brand strong` |
| `--font-accent` | `'Oswald', sans-serif` | `h2` |
| `--font-body` | `'Inter', system-ui, -apple-system, sans-serif` | Body text, inputs, buttons, pills |
| `0.72rem` | — | `.lang-switch button`, `.badge-aal2`, `.badge-unsaved`, `.tour-step` |
| `0.74rem` | — | `.admin-brand span`, `.meta-pill` |
| `0.75rem` | — | `.tag-men`, `.tag-women`, `.tag-closed` |
| `0.76rem` | — | `.toast-btn`, `.btn-ghost` |
| `0.78rem` | — | `.field-hint`, `.field-error`, `.field > span:first-child` |
| `0.8rem` | — | `.tab-bar button`, `.toggle`, `.btn-outline-sm` |
| `0.82rem` | — | `.btn-danger-sm` |
| `0.84rem` | — | `h3`, `.link-btn` |
| `0.85rem` | — | `.toast-item`, `.diff-row`, `.alert` |
| `0.86rem` | — | `.preview-row`, `.btn-outline` |
| `0.88rem` | — | `.muted`, `.btn-gold`, `.btn-danger-solid` |
| `0.9rem` | — | `.preview-fee` |
| `0.92rem` | — | `input`, `select` |
| `1.05rem` | — | `h2` |
| `1.15rem` | — | `.toast-close` |
| `1.2rem` | — | `.admin-brand strong` |
| `2rem` | — | `h1` |

### Spacing Values (Padding, Margin, Gap)

| Value | Where Used |
| --- | --- |
| `0.1rem 0.25rem` | `.toast-close` padding |
| `0.15rem 0.5rem` | `.tag-men`, `.tag-women`, `.tag-closed` padding |
| `0.2rem` | `.diff-row` gap |
| `0.25rem` | `.secret-box` gap, `.help-item` gap |
| `0.25rem 0.65rem` | `.badge-aal2`, `.badge-unsaved`, `.meta-pill` padding |
| `0.28rem` | `.tab-bar` padding, `.slot-wrap` gap |
| `0.28rem 0.6rem` | `.toast-btn` padding |
| `0.3rem` | `.preview-tags` gap |
| `0.35rem` | `.field` gap, `.toast-actions` gap, `.tab-bar` gap, `.slot-row` gap |
| `0.35rem 0.6rem` | `.lang-switch button` padding |
| `0.36rem 0.65rem` | `.btn-ghost` padding |
| `0.4rem` | `.toggle` gap, `.diff-vals` gap, `.preview-row` gap |
| `0.4rem 0.6rem` | `.btn-danger-sm` padding |
| `0.4rem 0.75rem` | `.btn-outline-sm` padding |
| `0.45rem` | `.admin-header-actions` gap, `.dash-meta` gap, `.btn-gold` gap |
| `0.5rem` | `.toast-region` gap, `.day-head` gap, `.plan-foot` gap, `.preview-block` gap, `.tour-card` gap, `.tour-actions` gap |
| `0.55rem 0.2rem` | `.tab-bar button` padding |
| `0.6rem` | `.admin-brand` gap, `.slots-list` gap, `.diff-box` gap, `.modal-actions` gap |
| `0.62rem 0.7rem` | `input`, `select` padding |
| `0.65rem` | `.admin-header` gap, `.grid-3` gap, `.action-bar` gap, `.help-item` padding-top |
| `0.65rem 0.85rem` | `.alert` padding |
| `0.65rem 1rem` | `.btn-outline`, `.btn-danger-solid` padding |
| `0.68rem 1.15rem` | `.btn-gold` padding |
| `0.7rem` | `.toggle-group` gap |
| `0.75rem` | `.toast-item` gap, `.day-card`/`.plan-card` gap, `.qr-box` padding, `.diff-box` padding, `.preview-block` padding-top, `.help-list` gap |
| `0.75rem 0.85rem` | `.action-bar` padding (bottom adds `env(safe-area-inset-bottom)`) |
| `0.75rem 0.9rem` | `.toast-item` padding |
| `0.8rem` | `.stack` gap |
| `0.85rem` | `.modal-card` gap |
| `0.85rem 1rem` | `.admin-header` padding |
| `0.9rem` | `.auth-card` gap |
| `0.95rem` | `.dash` gap |
| `0.95rem 1rem` | `.tour-card` padding |
| `1rem` | `.admin-card` padding, `.modal-backdrop` padding |
| `1.15rem 0.85rem` | `.admin-main` padding |
| `1.2rem` | `.modal-card` padding |
| `1.75rem auto` | `.auth-card` margin |
| `4.5rem` | `.toast-region` top offset |
| `calc(4.85rem + env(safe-area-inset-bottom))` | `.tour-card` bottom offset |
| `calc(5.75rem + env(safe-area-inset-bottom))` | `.admin-shell` padding-bottom |

### Border Radius Values

| Value | Where Used |
| --- | --- |
| `7px` | `.toast-btn` |
| `9px` | `.tab-bar button` |
| `10px` | `input`, `select`, `.alert`, `.btn-gold`, `.btn-outline`, `.btn-outline-sm`, `.btn-ghost`, `.btn-danger-sm`, `.btn-danger-solid`, `.link-btn` |
| `12px` | `.toast-item`, `.tab-bar`, `.qr-box`, `.diff-box` |
| `14px` | `.admin-card`, `.tour-card` |
| `16px` | `.modal-card` |
| `50%` | `.btn-spinner` |
| `999px` | `.lang-switch`, `.badge-aal2`, `.badge-unsaved`, `.meta-pill`, `.tag-men`, `.tag-women`, `.tag-closed` |

### Breakpoints & Motion Settings

| Rule | Exact Value |
| --- | --- |
| Layout breakpoint | `@media (min-width: 38em)` (`608px`) — `.grid-3` switches `1fr` → `repeat(3, minmax(0, 1fr))` |
| Reduced motion | `@media (prefers-reduced-motion: reduce)` — disables transitions on all Vue transitions, buttons, inputs, selects, and disables `.btn-spinner` animation |
| Named transition durations | `150ms ease`, `180ms ease`, `200ms ease`, `220ms cubic-bezier(0.22, 1, 0.36, 1)`, spinner `0.7s linear infinite` |

# aethonlab.cv — landing page (new, 29 Dec 2026)

Rebuilt as a modern dark, English-first landing site. Owner removed the previous multi-page site
(about/work/privacy/board) on 29 Dec 2026.

## Design

- **Aesthetic:** editorial signal-lab — near-black blue canvas, acid-lime signal accent, thin grid.
- **Type:** Instrument Serif (display) + system sans (body) + JetBrains Mono (labels); self-hosted fonts.
- **Signature:** rotating signal dial in the hero + ticker strip; quiet project cards below.
- **Sections:** hero → selected work (BetaChat, AETHON, next) → the lab → contact (copy email button) → footer.
- **Accessibility:** semantic HTML, skip link, visible focus, reduced-motion support, no inline styles/scripts.

## Files

| File | Purpose |
|---|---|
| `index.html` | Landing page |
| `work.html` | Full work page — BetaChat, AETHON, AETHON Hub in detail |
| `notes/index.html` | Notes index — short write-ups from the bench |
| `notes/*.html` | Three notes: assistant-that-falls-back, shipping-a-chat-app, study-hub-with-no-backend |
| `privacy.html` | Short privacy page (incl. how the on-site assistant handles questions) |
| `404.html` | Styled not-found page |
| `notes/feed.xml` | RSS feed for the notes |
| `assets/styles.css` | Tokens, layout, components, responsive, reduced motion |
| `assets/main.js` | Copy-email button + year |
| `assets/aethon-ai.css` | AETHON AI widget styles (uses tokens from `styles.css`) |
| `assets/aethon-ai.js` | AETHON AI: rules brain + optional cloud model via proxy; safe mini-markdown rendering; no cookies/storage; CSP-safe external file |
| `assets/og.png` | Open Graph share image (1200×630) |
| `assets/shots/` | Real screenshots of BetaChat, AETHON Hub and the assistant (webp) |
| `assets/fonts/` | Instrument Serif (normal/italic), JetBrains Mono |
| `assets/favicon.svg` | Signal mark |
| `_headers` | CSP + security headers (Cloudflare/Netlify syntax) |
| `CNAME`, `.nojekyll` | GitHub Pages config |
| `robots.txt`, `sitemap.xml` | Crawl basics |

## Deployment

### Live target: GitHub Pages
- Main repo: `smarttv4996-dot/aethonlab-site` → custom domain `aethonlab.cv`
- BetaChat subdomain repo: `smarttv4996-dot/betachat-aethonlab` → custom domain `betachat.aethonlab.cv`
- BetaChat source lives in `D:\Default Project\sites\betachat.aethonlab.cv`

DNS at Ola.cv (panel → Edit DNS Records) for GitHub Pages:

| Type | Name | Value |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| CNAME | `www` | `smarttv4996-dot.github.io` |
| CNAME | `betachat` | `smarttv4996-dot.github.io` |

Keep the AgentMail MX/TXT records (root MX, mail MX/TXT, `_dmarc`, `agentmail._domainkey`) untouched.
Replace the old `www → aethonlab.cv` CNAME.

### Cloudflare Pages preview (also deployed)
Cloudflare Pages redirects `*.html` to clean URLs (`/work.html` → `/work`); GitHub Pages serves the `.html` files directly.
```powershell
npx --yes wrangler@latest pages deploy <stage> --project-name aethonlab --branch main --commit-dirty=true
```
Preview aliases: `https://aethonlab.pages.dev`, `https://aethonlab-betachat.smarttv4996.workers.dev`.
Custom domains there depend on the zone being on Cloudflare DNS, so GitHub Pages is the live path.

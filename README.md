# qup-admin

**admin.qupda.com** — one dashboard for visits to qupda.com, space, asi, recover and pulse.
Next.js on Vercel; `/api/*` is forwarded to the qup-admin-api on DigitalOcean (`src/proxy.js`).

- Visitors and page views per day (or hour), stacked by site, with comparison to the previous period
- Live visitors, top pages, sources, countries, devices, App Store / Google Play clicks
- `public/t.js` — the tracking script the sites load

## Add tracking to a site

In the site's `app/layout.jsx`, inside `<body>`:

```jsx
import Script from "next/script";

<Script src="https://admin.qupda.com/t.js" strategy="afterInteractive" />
```

Custom events: `window.qupTrack("signup", { plan: "free" })`.

## Environment (Vercel)

| Variable | Value |
| --- | --- |
| `API_URL` | the DigitalOcean URL of qup-admin-api |
| `PROXY_SECRET` | the same value as on the API |

## Run locally

```bash
cp .env.example .env.local
npm install
npm run dev   # http://localhost:3000 (API on :4100)
```

# allmyfriendsarebusy

Mobile-first group **free/busy heatmap** — when2meet’s job, Partiful taste. Not RSVP.

Brand is lowercase **allmyfriendsarebusy**. Default slots are **30 minutes**. Hosts can **lock** a time and export **`.ics`** + copy an announcement.

## Quick start (local, no Cloudflare)

```bash
npm install
npm run dev
```

Open the printed local URL. The SPA uses an in-browser **mock store** (`localStorage`) when `VITE_API_BASE` is unset, so Create → Share → Name → Paint → Heatmap → Lock works offline.

Scrapbook / chalk **UI mockup gallery** (does not replace the live theme): `/mockups` — three variants × Create / Paint / Heatmap.

```bash
npm run build    # typecheck + production bundle
npm run preview  # serve dist locally
```

## GitHub Pages base path

Vite `base` defaults to `/allmyfriendsarebusy/` (repo Pages URL).

| Host | Set |
| --- | --- |
| GitHub Pages (`user.github.io/allmyfriendsarebusy/`) | default / `VITE_BASE=/allmyfriendsarebusy/` |
| Custom domain or root | `VITE_BASE=/` |

Workflow: `.github/workflows/pages.yml` builds with the repo base and deploys on push to `main`. Enable **Settings → Pages → GitHub Actions** after merge.

## Cloudflare Worker + D1 (optional multiplayer)

Local demo does **not** need this. For real cross-device persistence:

```bash
cd worker
npm install
# wrangler login
# wrangler d1 create amfab   # paste database_id into wrangler.toml
npm run db:init
npm run deploy
```

Then rebuild the SPA with the Worker URL:

```bash
VITE_API_BASE=https://allmyfriendsarebusy-api.<you>.workers.dev npm run build
```

API surface:

- `POST /api/events` — create
- `GET /api/events/:id` — snapshot (poll ~5–10s while tab visible)
- `PUT /api/events/:id/availability` — upsert paint bitset
- `POST /api/events/:id/lock` — finalize slot

Schema: `worker/schema.sql`.

## Product loop

1. **Create** — title, date range, daily window, timezone  
2. **Share** — secret link (`/e/:id`)  
3. **Name** — display name + optional passphrase  
4. **Paint** — tap/drag free cells (scroll vs paint separated)  
5. **Heatmap / best times** — overlap counts + ranked windows  
6. **Lock** — announcement text + `.ics`

## Out of scope (v1)

Calendar OAuth, accounts, SMS, days-of-week mode, WebSockets, Partiful-style RSVP.

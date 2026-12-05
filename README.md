# allmyfriendsarebusy

Mobile-first group **free/busy heatmap** — when2meet’s job, Partiful taste. Not RSVP.

Brand is lowercase **allmyfriendsarebusy**. Production UI is **Variant B3** (coral stamp + slate ink scrapbook). Hosts pick **Hours** (30-min grid) or **Days** (whole-day meetup availability), then **lock** and export **`.ics`** + copy an announcement.

## Quick start (local, no Cloudflare)

```bash
npm install
npm run dev
```

Open the printed local URL. The SPA uses an in-browser **mock store** (`localStorage`) when `VITE_API_BASE` is unset, so Create → Share → Name → Paint → Heatmap → Lock works offline.

Scrapbook / chalk **UI mockup gallery**: `/mockups`.

```bash
npm run build    # typecheck + production bundle
npm run preview  # serve dist locally
```

### Try both modes

1. **Hours** — Create with Hours selected → paint 30-min cells → group heatmap → lock a window.  
2. **Days** — Create with Days selected (defaults to ~2 weeks) → paint calendar day chips / drag ranges → day-level heatmap + ranked best days → lock.

## GitHub Pages base path

Vite `base` defaults to `/allmyfriendsarebusy/` (repo Pages URL).

| Host | Set |
| --- | --- |
| GitHub Pages (`user.github.io/allmyfriendsarebusy/`) | default / `VITE_BASE=/allmyfriendsarebusy/` |
| Custom domain or root | `VITE_BASE=/` |

Workflow: `.github/workflows/pages.yml` builds with the repo base and deploys on push to `main`.

**One-time owner click (required before the site is live):** open
[Settings → Pages](https://github.com/unfyt/allmyfriendsarebusy/settings/pages) → under **Build and deployment → Source**, choose **GitHub Actions** → Save.
Then re-run the failed **Deploy GitHub Pages** workflow (or push any commit to `main`). Expected URL:
`https://unfyt.github.io/allmyfriendsarebusy/`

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

- `POST /api/events` — create (`availabilityMode`: `hours` | `days`)
- `GET /api/events/:id` — snapshot (poll ~5–10s while tab visible)
- `PUT /api/events/:id/availability` — upsert paint bitset
- `POST /api/events/:id/lock` — finalize slot / day

Schema: `worker/schema.sql` (`availability_mode` column).

## Product loop

1. **Create** — title, Hours/Days mode, date range, (hours: daily window), timezone  
2. **Share** — secret link (`/e/:id`)  
3. **Name** — display name + optional passphrase  
4. **Paint** — hours grid or day calendar chips (scroll vs paint separated)  
5. **Heatmap / best times|days** — overlap counts + ranked windows  
6. **Lock** — announcement text + `.ics` (all-day for Days mode)

## Out of scope (v1)

Calendar OAuth, accounts, SMS, WebSockets, Partiful-style RSVP.

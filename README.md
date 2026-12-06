# allmyfriendsarebusy

Mobile-first group **free/busy heatmap** for getting busy friends together. Not RSVP.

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

## Share previews (Open Graph)

Static tags in `index.html` + scrapbook image `public/og-scrapbook.jpg` (absolute URLs on `https://unfyt.github.io/allmyfriendsarebusy/…`).
Live crawlers read the static title **allmyfriendsarebusy**, brand description, `twitter:card=summary_large_image`, and that image.

Deep links (`/e/:id`) on GitHub Pages would otherwise hit the default “Page not found” HTML (no OG tags). The Vite build copies `index.html` → `dist/404.html` so project Pages serves the SPA (same branded meta) for unknown paths. Browsers still get client-updated `document.title` / `og:title` after load; true per-event crawler titles need SSR (not available on plain GitHub Pages).

Messengers cache OG aggressively. To re-check after a deploy:

- Slack: paste the URL in [https://app.slack.com/block-kit-builder](https://app.slack.com/block-kit-builder) is not enough — use “unfurl” by pasting in a DM, or append a harmless query (`?v=2`) once.
- Facebook/Meta: [Sharing Debugger](https://developers.facebook.com/tools/debug/) → scrape again.
- Twitter/X: [Card Validator](https://cards-dev.twitter.com/validator) (or paste in a draft).
- iMessage/WhatsApp: often need a fresh URL (`?v=…`) or wait; there is no public purge UI.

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

- `POST /api/events` — create (`availabilityMode`: `hours` | `days`; assigns 6-char `shortCode`)
- `GET /api/events/:id` — snapshot by long id (poll ~5–10s while tab visible)
- `GET /api/events/code/:code` — snapshot by 6-char join code
- `PUT /api/events/:id/availability` — upsert paint bitset
- `POST /api/events/:id/lock` — finalize slot / day
- `POST /api/events/:id/invites` — create invite (name + E.164 phone + consent); returns `token` (no phone)
- `GET /api/invites/:token` — resolve invite → hang + suggested display name (phone never returned)

Schema: `worker/schema.sql` (`availability_mode`, `short_code`, `invites`, `sms_send_log`).

SPA routes: `/e/:id` (hang), `/i/:token` (invite join lobby). GitHub Pages deep links use the existing `404.html` = `index.html` SPA fallback (covers `/i/…` too).

### Invites + SMS stub

Organizer **Invite a friend** creates a D1 `invites` row (token bound to hang + normalized name + E.164). The UI copies `/i/{token}` — SMS is **stubbed**.

**Twilio hook point:** Worker `stubSendSms()` in `worker/src/index.ts` (called after invite create). Replace the stub with a real provider send, then insert `sms_send_log` on success. Caps scaffolded: ≤3 SMS per `phone+event` via `sms_send_log`; optional `SMS_KILL_SWITCH` env var. Nudge / locked kinds are reserved for later cron.

Local mock store mirrors create/resolve without a Worker.

### D1 migration (join codes)

If the D1 database already exists without `short_code`, run:

```sql
ALTER TABLE events ADD COLUMN short_code TEXT;
UPDATE events SET short_code = lower(substr(hex(randomblob(4)), 1, 6))
  WHERE short_code IS NULL OR short_code = '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_events_short_code ON events(short_code);
```

### D1 migration (invites)

If the D1 database already exists without invites:

```bash
cd worker && npm run db:migrate-invites
```

(`migrations/002_invites.sql` — `invites` + `sms_send_log`.) Then redeploy the Worker (`cd worker && npm run deploy`).

## Product loop

1. **Create** — title, Hours/Days mode, date range, (hours: daily window), timezone  
2. **Share** — secret link (`/allmyfriendsarebusy/e/:id`) + 6-char join code  
3. **Join** — home “Got a code?” or open the long URL  
4. **Name** — display name (remembered) + optional readable passphrase  
5. **Paint** — hours grid or day calendar chips (scroll vs paint separated)  
6. **Heatmap / best times|days** — overlap counts + ranked windows  
7. **Lock** — announcement text + `.ics` (all-day for Days mode)

## Out of scope (v1)

Calendar OAuth, accounts, live Twilio SMS (invite base + stub only), WebSockets, Partiful-style RSVP.

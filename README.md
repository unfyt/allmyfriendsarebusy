# allmyfriendsarebusy

**[Live demo →](https://unfyt.github.io/allmyfriendsarebusy/)**

Your friends are booked solid through the holidays. You just want one night that actually works.

**allmyfriendsarebusy** is a mobile-web free/busy heatmap for that problem — scrapbook paper, chalk circles, no RSVP theater. Paint the days (or hours) you’re free; the group heatmap lights up where everyone overlaps. Lock it when you’ve got a winner.

<p align="center">
  <img src="docs/readme/home-create.png" alt="Create a hang on the scrapbook home screen" width="280" />
</p>

## How it works

1. **Create** a hang — Days (whole-day free/busy) or Hours (30‑min grid). Days is the holiday default.
2. **Share** a short code, a link, or an SMS invite (Twilio).
3. **Paint** your free days / slots. Friends do the same.
4. **Heatmap** shows overlap. Pick a best window, **lock**, grab `.ics` + announcement text.

<p align="center">
  <img src="docs/readme/hang-paint.png" alt="Painting free days with chalk circles" width="240" />
  &nbsp;
  <img src="docs/readme/hang-heatmap.png" alt="Group heatmap with coral chalk intensity" width="240" />
</p>

<p align="center">
  <img src="docs/readme/invite.png" alt="Invite a friend by name and phone" width="240" />
  &nbsp;
  <img src="docs/readme/lock.png" alt="Lock confirm dialog for the chosen day" width="240" />
</p>

Not calendar OAuth. Not “who’s coming?” It’s who can show up — then pick a time and stick the landing.

## Stack (weekend-project edition)

| Piece | What |
| --- | --- |
| **SPA** | React + Vite, scrapbook B3 (coral + slate), GitHub Pages |
| **API** | Cloudflare Worker + D1 — hangs, paint bitsets, lock/unlock, invite tokens |
| **SMS** | Twilio invites / locked texts, capped and STOP-aware |

Local demo runs without Cloudflare (`localStorage` mock). Multiplayer hangs hit the Worker.

## Try it

```bash
npm install
npm run dev
```

Open the printed URL, create a hang, paint a few days, flip to the heatmap.

Production: **https://unfyt.github.io/allmyfriendsarebusy/**

## Developers (light)

```bash
npm install && npm run dev     # mock store, no Cloudflare needed
npm run build && npm run preview
```

Multiplayer: Cloudflare Worker + D1 under `worker/` (`wrangler` deploy, Twilio secrets for SMS). Pages base path defaults to `/allmyfriendsarebusy/`.

---

Brand is lowercase **allmyfriendsarebusy**. Built as a fun weekend project to get busy friends in the same room — especially around the holidays.

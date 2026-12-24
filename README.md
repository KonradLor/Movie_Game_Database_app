# Media Databank

A personal, self-hosted web portal to catalogue the movies, series, anime,
documentaries and games you have watched and played — when, how many times,
and what you thought of them. A poster gallery with live search, friends,
statistics and per-entry privacy, in five colour themes.

> ⚠️ **Proprietary software.** This project is **not** open source. Usage,
> copying, deployment or modification requires the prior written consent of the
> author. See [LICENSE](./LICENSE).

---

## Features

- 🎬 **Catalogue** movies, series, anime, documentaries and games as poster tiles.
- 🔎 **Auto metadata** from **TMDB** (films/series) and **IGDB** (games, optional),
  with a **local write-through cache** — once fetched, data is stored in your own
  database and the portal works autonomously, independent of those APIs.
- ✍️ **Full editing** through the portal: title, year, duration, description,
  rating, personal opinion, dates, watch count, tags — or fully manual entries
  with your own uploaded poster. Titles and descriptions in three languages.
- 👤 **People & companies**: open an actor / director / studio, click
  *"More information"* to fetch and cache their full filmography.
- 🔒 **Three privacy levels**, chosen per entry: **Everyone** (`EVERYONE`, also
  signed-out visitors), **Friends** (`PUBLIC`, the default) and **Only me**
  (`PRIVATE`). The old `UNLISTED` value behaves like `PRIVATE`. All checks live in
  `src/lib/visibility.ts`.
- 👥 **Friends**: add by code, follow, see their activity, send recommendations.
- 🔑 **Authentication** via **Authentik OIDC** (single sign-on; Google login flows
  through Authentik). Admin determined by e-mail allowlist.
- 📊 **Statistics**: totals, hours watched, distribution by category and rating.
- 📝 **Watchlist** ("want to watch") with one-click "mark as watched".
- 🎲 **Random picker**, **"On this day"**, and **JSON / CSV export** of your data.
- 🌐 **Three languages**: English (default), Lithuanian and German.
- 🖥️ **Desktop-first**: phones show a polite "open on a computer" notice.

## Tech stack

- **Next.js 15** (App Router, React 19, TypeScript)
- **Tailwind CSS v4**
- **Prisma 6** + **PostgreSQL**
- **Auth.js (NextAuth v5)** with the Authentik provider
- **next-intl** for internationalisation
- **Docker** (multi-stage, ARM64) + **Caddy** reverse proxy for deployment

## Getting started (local development)

> Requires Node.js and a local PostgreSQL instance.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
#    Fill in: TMDB token, DATABASE_URL, AUTH/Authentik values, etc.

# 3. Apply the database schema
npx prisma migrate deploy   # or: npx prisma migrate dev

# 4. (optional) seed example data
npm run db:seed

# 5. Run the dev server
npm run dev                 # http://localhost:3000

# 6. Run the tests (visibility rules, translations, theme contrast)
npm test
```

For local development without SSO, set `DEV_ADMIN=true` in `.env`. This admin
bypass works **only** outside production (`NODE_ENV !== "production"`).

## Environment variables

See [`.env.example`](./.env.example). Secrets (`.env`) are never committed.

| Variable | Purpose |
| --- | --- |
| `TMDB_READ_TOKEN` / `TMDB_API_KEY` | TMDB metadata |
| `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` | IGDB (games) via Twitch |
| `AUTHENTIK_ISSUER` / `AUTHENTIK_CLIENT_ID` / `AUTHENTIK_CLIENT_SECRET` | OIDC login |
| `AUTH_SECRET` | Auth.js session secret |
| `SESSIONS_VALID_AFTER` | Nurodžius UTC laiką (pvz., `2026-12-13T18:00:00Z`), anksčiau sukurtos sesijos ir sesijos be prisijungimo laiko nebegalioja. Tuščia reikšmė patikrą išjungia. |
| `ADMIN_EMAIL` | E-mail granted admin rights |
| `DATABASE_URL` / `POSTGRES_PASSWORD` | PostgreSQL connection |

## Deployment

Designed to run as a Docker service behind an existing Caddy reverse proxy
(automatic HTTPS) on a subdomain, with its own isolated PostgreSQL container.
See `docker-compose.yml` and `Dockerfile`.

The production database has no Prisma migration history, so `prisma migrate deploy`
does not work there. Apply each new `prisma/migrations/*/migration.sql` directly with
`psql` **before** deploying the code that needs it.

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.

## License

Proprietary — All Rights Reserved. Use only with the author's written consent.
See [LICENSE](./LICENSE).

---

## Lietuviškai (santrauka)

**Media Databank** — asmeninis, savame serveryje talpinamas portalas filmams,
serialams, anime, dokumentikai ir žaidimams, kuriuos žiūrėjai ar žaidei,
katalogizuoti: kada, kiek kartų ir kaip patiko. Plakatų galerija su paieška,
draugais, statistika ir kiekvieno įrašo privatumo valdymu.

> ⚠️ **Nuosavybinė programinė įranga.** Tai **ne** atviro kodo projektas.
> Naudoti, kopijuoti, diegti ar modifikuoti galima tik gavus išankstinį
> rašytinį autoriaus sutikimą. Žr. [LICENSE](./LICENSE).

**Pagrindinės funkcijos:**
- Filmų/serialų/anime/dokumentikos/žaidimų katalogas plytelėmis.
- Automatiniai metaduomenys iš **TMDB** (ir **IGDB** žaidimams) su **lokaliu
  kešavimu** — po pirmo parsiuntimo viskas saugoma tavo duomenų bazėje ir
  portalas veikia autonomiškai.
- Pilnas redagavimas per portalą arba rankinis įvedimas (įvertinimas, nuomonė,
  datos, kiek kartų žiūrėta, žymos).
- **Asmenys ir kompanijos**: aktoriaus/režisieriaus/studijos puslapiai su
  „Daugiau informacijos" (filmografija, kešuojama).
- **Trijų lygių privatumas** kiekvienam įrašui: „Visiems“, „Draugams“ (numatyta), „Tik man“.
- **Draugai**: pridėjimas pagal kodą, sekimas, veikla, rekomendacijos.
- **Prisijungimas** per **Authentik OIDC** (SSO; Google login eina per Authentik).
- **Statistika**, **watchlist**, **atsitiktinis parinkėjas**, **„Šią dieną"**,
  **JSON/CSV eksportas**.
- Trys kalbos: EN (numatytoji), LT, DE. Penkios spalvų temos.
- Skirta kompiuteriui; telefone rodomas mandagus pranešimas.

**Technologijos:** Next.js 15, React 19, TypeScript, Tailwind v4, Prisma 6 +
PostgreSQL, Auth.js (Authentik), next-intl, Docker + Caddy.

**Licencija:** nuosavybinė, visos teisės saugomos — naudojimas tik su autoriaus
rašytiniu sutikimu.

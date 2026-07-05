# GeoMix

**GeoMix** is a free, interactive geography quiz platform focused on Greece and the world. Built with Next.js and Leaflet, it offers map-based quizzes for Greek peripheries and regional units (νομοί), plus continent-wide modes for countries, capitals, flags, and reverse guessing.

Live at **[geomix.gr](https://geomix.gr)**

---

## Screenshots

### Landing page

Choose from Greece and continent quiz modes - regions, nomoi, countries, capitals, flags, and reverse mode.

![GeoMix landing page - quiz game selection](docs/screenshots/landing.png)

### Νομοί quiz

Click the map to find the correct regional unit. Includes quiz and explore modes.

![Nomoi quiz - find the regional unit Arta on the map](docs/screenshots/nomoi-quiz.png)

### Reverse mode (Europe)

A highlighted country appears on the map - pick the correct name from four options.

![Europe reverse mode - identify Luxembourg on the map](docs/screenshots/europe-reverse.png)

---

## Features

| Mode | Description |
|------|-------------|
| **Περιφέρειες** | Locate Greece's 13 peripheries on the map |
| **Νομοί** | Find all 54 regional units (νομοί) |
| **GeoGuessr Ελλάδας** | Google Street View + guess on a Leaflet map; leaderboard, 5/10/20 rounds |
| **Countries** | Map quizzes for Europe, Asia, Africa, North & South America |
| **Capitals** | Match capitals to countries |
| **Flags** | Identify countries from their flags |
| **Reverse** | See a highlighted region - pick the correct name or flag |
| **Explore** | Free-browse mode on Greece maps (no scoring) |

- Greek UI with English toggle (i18next)
- Mobile-friendly Leaflet maps with fractional zoom (`zoomSnap: 0`)
- Static export - fast hosting on any CDN
- Optional Supabase auth for Greece GeoGuessr (3 game starts per month)

---

## Tech stack

**Frontend** (`/`)

- Next.js 16 (Pages Router, static export)
- React 19, Tailwind CSS 4, Framer Motion
- Leaflet / react-leaflet, d3-geo
- Google Maps JS API (Street View for GeoGuessr)

**Backend** (`/backend`) - Greece GeoGuessr only

- Express + serverless-http (AWS Lambda Function URL)
- Prisma + PostGIS (Supabase Postgres)
- Supabase JWT auth
- Deployed via CloudFront

---

## Getting started

### Frontend

```bash
npm install
cp .env.example .env.local   # optional - only needed for GeoGuessr
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Map quizzes work without any env vars.

### Backend (Greece GeoGuessr)

```bash
cd backend
npm install
cp .env.example .env
npm run docker:up              # PostGIS + API on :4000
npm run docker:seed            # seed Street View locations
```

Set in the root `.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=...
```

### Build & test

```bash
# Frontend
npm run build
npm test

# Backend
cd backend && npm run build && npm test
```

CI runs both on every push/PR to `main` (`.github/workflows/ci.yml`).

---

## Project structure

```
├── src/
│   ├── pages/           # Next.js pages (quiz routes, landing)
│   ├── components/      # MapQuiz, GeoGuessGame, UI
│   └── lib/             # i18n, API client, data loaders
├── public/
│   ├── data/            # GeoJSON + questions JSON
│   └── locales/         # el.json, en.json
├── backend/
│   ├── src/             # Express app, services, routes
│   ├── prisma/          # Schema + PostGIS migrations
│   └── scripts/         # Location seed, AWS deploy
├── scripts/             # Python data pipeline (Natural Earth, GADM, …)
└── docs/
    ├── screenshots/     # README images
    ├── api-deployment.md
    └── projections.md
```

---

## Data pipeline

GeoJSON boundaries and question files are generated offline:

- **Peripheries** - Natural Earth 10m → `scripts/extract_regions.py` → `public/data/greece-regions.geojson`
- **Νομοί** - click_that_hood → `scripts/fetch_click_that_hood.py` → `public/data/greece-nomoi.geojson`
- **Continents** - `scripts/fetch_*.py` per region

GeoJSON feature IDs must match answer values in the questions JSON - mismatches cause silent wrong-answer bugs.

---

## Deploy

| Component | Method |
|-----------|--------|
| Frontend | Static export → S3/CloudFront (`npm run build`, `scripts/deploy_frontend.sh`) |
| API | Lambda Function URL + CloudFront - [docs/api-deployment.md](docs/api-deployment.md) |
| Database | Supabase Postgres with PostGIS extension |

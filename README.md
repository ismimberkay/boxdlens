# BoxdLens

[![React + TypeScript](https://img.shields.io/badge/React%2018-TypeScript%205-3178C6?style=flat-square)](#features)
[![Local-Only](https://img.shields.io/badge/Architecture-Local--Only-00e054?style=flat-square)](#data--privacy)
[![Version](https://img.shields.io/badge/Version-1.0.0-40bcf4?style=flat-square)](https://github.com/ismimberkay/boxdlens/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-ff8000?style=flat-square)](#license)

<p align="center">
  <a href="https://berkaymanci.cloud/"><img src="https://img.shields.io/badge/WEB-berkaymanci.cloud-0F172A?style=for-the-badge&labelColor=1E293B" alt="berkaymanci.cloud" /></a>
  <a href="mailto:contact@berkaymanci.cloud"><img src="https://img.shields.io/badge/MAIL-contact%40berkaymanci.cloud-2563EB?style=for-the-badge&labelColor=1E293B" alt="contact@berkaymanci.cloud" /></a>
</p>

**Live App:** [https://ismimberkay.github.io/boxdlens/](https://ismimberkay.github.io/boxdlens/)

**A client-side Letterboxd analytics dashboard that turns your official ZIP or CSV export into viewing heatmaps, habit charts, a world cinema map, and shareable PNG recap cards—processed entirely in your browser.**

Built with **React 18**, **TypeScript**, **Vite 6**, **Tailwind CSS**, **Recharts**, **d3-geo**, **JSZip**, and **PapaParse**, BoxdLens runs as a static single-page app with no backend server. All CSV parsing, metric computation, choropleth projection, and Canvas PNG rendering happen locally on your device; the only outbound network calls are optional TMDB API lookups when you supply your own personal TMDB key.

> **Quick Start:** Open the [**Live App**](https://ismimberkay.github.io/boxdlens/) directly in your browser (or run `npm install && npm run dev` locally), then click **Explore Demo** (199 pre-enriched films) or drop your Letterboxd `.zip` export directly onto the upload zone.

---

## Quick Navigation

**For Users:** [Why This Dashboard?](#why-this-dashboard) · [Setup & Usage](#setup--usage) · [Features](#features) · [Data & Privacy](#data--privacy) · [Known Limitations](#known-limitations)  
**For Developers:** [Scripts & Development](#scripts--development) · [Project Structure](#project-structure) · [Deployment](#static-deployment) · [License](#license)

---

## Why This Dashboard?

* **Complete history via official ZIP export:** Letterboxd does not offer an open public API for full profile analytics, and public RSS feeds only cover the latest ~50 entries. Parsing your official `.zip` archive loads 100% of your watched catalog, diary, ratings, reviews, watchlist, likes, and lists instantaneously without scraping.
* **Local-only processing and persistence:** Your export files never leave your browser. Parsed libraries, optional TMDB metadata, and preferences stay in `localStorage` with one-click JSON backup export and import.
* **Optional metadata enrichment and recap posters:** Connect a free personal TMDB key to unlock directors, production countries, genres, and runtimes, then export `1200x1500` (4:5) or `1200x675` (16:9) PNG recap cards for any year or all time.

---

## Setup & Usage

**Requirements:** Node.js 18+ and npm (for local development), plus a modern desktop or mobile browser.

### 1. Run Locally

```bash
git clone https://github.com/ismimberkay/boxdlens.git
cd boxdlens
npm install
npm run dev
```

### 2. Load Your Letterboxd Data

1. Sign in to Letterboxd on web and open **Settings -> Data**.
2. Click **Export Your Data** to download your personal `.zip` archive.
3. Drag the `.zip` archive (or individual `.csv` files) onto the BoxdLens dropzone—no unzipping required.
4. To preview every view first without uploading files, click **Explore Demo**.

### 3. Optional TMDB Enrichment

Letterboxd CSV exports omit directors, production countries, genres, and runtimes. To unlock the **Directors, Countries & Genres** tab for your own library:

1. Sign in to [themoviedb.org](https://www.themoviedb.org/settings/api) and request a free personal Developer API key.
2. Open **Settings** in BoxdLens and paste either your **v4 Read Access Token (JWT)** or **v3 API Key** (format is auto-detected).
3. Click **Save & Verify**, then enrich either the currently selected year or your full catalog using the pause, resume, cancel, and retry-unmatched controls.

---

## Features

| Area | Capability |
| --- | --- |
| **CSV & ZIP Ingestion** | Reads full `.zip` archives or loose `.csv` files (`watched.csv`, `diary.csv`, `ratings.csv`, `reviews.csv`, `watchlist.csv`, `profile.csv`, `comments.csv`, `likes/*.csv`, `lists/*.csv`). Automatically ignores `deleted/`, `orphaned/`, `__MACOSX/`, 0-row CSVs, and OS duplicate filenames such as `diary (1).csv`. Deduplicates overlapping diary, review, comment, list, and liked-list rows. Uses `ratings.csv` as the catalog rating source of truth while preserving per-entry `diary.csv` ratings for year-filtered views. |
| **Overview & Heatmap** | Displays 8 KPI cards (Total Watched, Diary Logs with unique film count, Average Rating, Liked Films, Watchlist, Rewatch Rate, Longest Streak in days with date range, and Watch Time), a responsive 365-day (All Time) or Jan 1–Dec 31 (year-filtered) viewing heatmap, Top 6 Rated Films, and Quick Highlights (Most Active Month, Favorite Release Decade, Liked vs Other average rating). |
| **Viewing Habits** | Monthly viewing volume (stacked First Watch vs Rewatch or Total; capped at the last 18 active months in All Time mode, all 12 months in year mode), First Watch vs Rewatch split bar, Day-of-Week bar chart, 0.5–5.0 star rating histogram with mean and median, Release Decade chart, and Top 12 Diary Tags chart. |
| **World Cinema Map & Directors** | Offline Natural Earth 1 choropleth built from `world-atlas/countries-110m.json` (176 inhabited territories, Antarctica excluded) with clickable country film drawers, Top 15 Countries, Most Watched Directors (top 15), Highest Rated Directors (top 15 with configurable thresholds of >=2, >=3, or >=5 films; default minimum 2), Top 12 Genres chart, and Runtime Insights (total unique catalog hours/minutes, average length, shortest/longest films). |
| **Library, Watchlist, Reviews & Lists** | Searchable, sortable, paginated (50 rows per page) Watched Library with rating, decade, director, country, genre, liked, and rewatched filters; Watchlist table with `TBA` badges for missing years; RFC 4180 multiline Review cards; expandable Letterboxd Lists (10-item preview + show all). |
| **Shareable PNG Recap Cards** | Client-side HTML5 Canvas export in Portrait `1200x1500` (4:5) and Landscape `1200x675` (16:9) with PNG download, clipboard image copy, and Web Share API support. |
| **Bilingual UI (EN / TR)** | Native English and Turkish copy across every screen, chart, localized country name (`Intl.DisplayNames`), genre, decade, compact date range, and PNG Recap Card. Auto-detects `tr` from `navigator.language` and defaults to `en` otherwise. |
| **Live Demo & Product Tour** | Pre-enriched 199-film sample library (`2025–2026`, 112 diary logs, 12 reviews, 20 watchlist items, 2 lists) plus 5-step Landing and 5-step Dashboard spotlight tours. |

---

## Data & Privacy

### Data Sources & Caching

| Source | Data Provided | Cache TTL |
| --- | --- | --- |
| **Letterboxd ZIP / CSV Export** | Watched catalog, diary logs, ratings, reviews, watchlist, profile favorites, comments, likes, lists, and any embedded CSV metadata columns | Persisted in `localStorage` (`boxdlens_data_v1`) until replaced or cleared by the user |
| **TMDB v3 API (`api.themoviedb.org/3`)** | Optional directors, production countries, genres, runtime, and poster path (`/configuration`, `/search/movie`, `/movie/{id}?append_to_response=credits`) | Persisted in `localStorage` (`boxdlens_meta_cache_v1`) across re-uploads until cleared; flushed every 10 films and on pause/cancel/unload |
| **Bundled World Atlas (`world-atlas/countries-110m.json`)** | Offline TopoJSON country geometries for the World Cinema Map | Bundled at build time; zero network requests |

### Browser Storage & Network Access

| Storage / Network Access | Why it is needed |
| --- | --- |
| `localStorage` (`boxdlens_data_v1`, `boxdlens_meta_cache_v1`, `boxdlens_settings_v1`, `boxdlens_tutorial_seen_v1`, `boxdlens_locale_v1`) | Stores your parsed library, cached TMDB metadata, TMDB key, tour state, and EN/TR language preference locally; includes `QuotaExceededError` handling and v1-to-v2 dataset schema migration |
| `https://api.themoviedb.org/3/*` (optional) | Contacted only when you enter a TMDB credential and click Verify or Enrich; uses max concurrency of 3 and exponential backoff (up to 3 retries) on HTTP 429/5xx |
| `navigator.clipboard.write` / `navigator.share` (optional) | Enables one-click Copy Image and native Share for generated PNG Recap Cards when supported by the browser |

All Letterboxd export parsing, analytics, map projection, and PNG generation stay 100% local and work offline after initial page load. Nothing is sent to any BoxdLens server. Re-uploading a newer Letterboxd export replaces your library while preserving your cached TMDB metadata.

---

## Scripts & Development

```bash
npm run dev       # Start Vite dev server
npm test          # Run 29 Vitest tests (ingestion, metrics, map projection, i18n, storage)
npm run build     # Type-check with tsc -b and build static bundle into dist/
npm run preview   # Preview the production build locally
```

The test suite in `src/__tests__/boxdlens.test.ts` covers CSV/ZIP ingestion, watched-count inflation guards, duplicate/folder filtering, RFC 4180 multiline parsing, year-filtered rating consistency, WorldCinemaMap projection and unique render keys, EN/TR dictionary parity, storage migration, and localized error resolution.

<details id="project-structure">
<summary><strong>Project Structure</strong></summary>

```text
boxdlens/
├── public/og-image.png                  # 1200×630 OpenGraph / Twitter social preview card
├── index.html                           # SPA entry point and metadata
├── vite.config.ts                       # Vite 6 config with manual vendor chunking
├── tailwind.config.js                   # Tailwind CSS 3 theme tokens
├── src/
│   ├── main.tsx                         # Root mount and localized ErrorBoundary
│   ├── BoxdLens.tsx                     # Main app state, routing, enrichment queue, modals
│   ├── analytics/
│   │   ├── filters.ts                   # Year filtering with period-scoped diary ratings
│   │   ├── overviewMetrics.ts           # KPIs, streaks, 365-day/yearly heatmap, highlights
│   │   ├── habitMetrics.ts              # Monthly, weekday, rating, decade, and tag metrics
│   │   └── metadataMetrics.ts           # Country, director, genre, and runtime aggregations
│   ├── components/
│   │   ├── layout/                      # TopHeader and LanguageSwitcher
│   │   ├── onboarding/                  # LandingScreen and 5-step ProductTour
│   │   ├── overview/                    # OverviewTab and ActivityHeatmap
│   │   ├── habits/                      # HabitsTab charts
│   │   ├── metadata/                    # MetadataTab and WorldCinemaMap
│   │   ├── library/                     # LibraryTab (Watched, Watchlist, Reviews, Lists)
│   │   ├── share/                       # ShareCardModal (Canvas PNG generator)
│   │   └── settings/                    # SettingsModal and UploadModal
│   ├── i18n/                            # I18nContext, en.ts, tr.ts, formatters.ts, types.ts
│   ├── services/
│   │   ├── ingestion.ts                 # JSZip + PapaParse Letterboxd export parser
│   │   ├── tmdbEnricher.ts              # TMDB v3/v4 client and pauseable enrichment queue
│   │   ├── countryCodes.ts              # ISO 3166-1 alpha-2 to numeric atlas mapping
│   │   ├── storage.ts                   # localStorage persistence, migration, JSON backup
│   │   └── demoData.ts                  # Pre-enriched 199-film demo dataset
│   ├── types/letterboxd.ts              # Shared TypeScript interfaces and error codes
│   └── __tests__/boxdlens.test.ts       # 29 Vitest unit and regression tests
```

</details>

<details id="static-deployment">
<summary><strong>Static Deployment</strong></summary>

BoxdLens builds to a pure static bundle in `dist/` with relative `./` asset paths (`base: command === 'build' ? './' : '/'` in `vite.config.ts`).

* **Vercel:** Connect the repository, keep the Vite preset (`npm run build`, output directory `dist`), and deploy.
* **Cloudflare Pages:** Connect the repository, set build command to `npm run build`, and set output directory to `dist`.
* **GitHub Pages:** Run `npm run build` and publish `dist/` via GitHub Actions or `gh-pages`.

</details>

---

## Known Limitations

* **No username-only lookup:** Because Letterboxd has no open public profile API and RSS feeds stop at ~50 entries, you must upload your official Letterboxd `.zip` or `.csv` export.
* **TMDB key required for metadata:** Directors, countries, genres, and runtimes are not included in Letterboxd exports; unlocking Tab 3 for personal libraries requires a free personal TMDB key.
* **Microstate map geometry:** `world-atlas/countries-110m.json` omits microstates such as Singapore (`SG`) at 110m resolution; those countries still appear in Top Countries and open their film list, but have no highlighted polygon on the SVG map.
* **Browser `localStorage` quota:** Very large libraries with thousands of TMDB-enriched films may approach browser storage limits (~5–10 MB per origin); use **Settings -> Export JSON Backup** to archive your state.
* **TMDB title matching:** Automated title/year matching can occasionally miss or mismatch obscure or unreleased titles; unmatched films are cached as `notFound` and can be retried with the **Retry unmatched** button in Tab 3.

---

## License

MIT — see [LICENSE](LICENSE).

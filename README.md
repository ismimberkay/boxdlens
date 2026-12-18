# BoxdLens

See the story behind your [Letterboxd](https://letterboxd.com) film diary. Drop your Letterboxd export `.zip` or `.csv` files to explore activity heatmaps, rating habits, world cinema maps, director rankings, and high-resolution shareable PNG recap cards—processed privately in your browser.

## Features

- **Overview & Activity Heatmap:** Lifetime catalog count, diary logs, average rating, rewatch rate, longest viewing streak, responsive 365-day / yearly activity heatmap, and top-rated highlights.
- **Viewing Habits:** Stacked monthly pace (first watches vs rewatches), day-of-week rhythm, 0.5–5.0 star distribution with mean/median, release decade breakdown, and diary tags.
- **World Cinema Map & Directors (Optional TMDB Enrichment):** Connect your own free TMDB v4 Read Access Token or v3 API Key to unlock an interactive world cinema map, most-watched and highest-rated director leaderboards, genre distributions, and runtime insights—saved in your browser and preserved across re-uploads.
- **Shareable PNG Recap Cards:** Generate crisp `1200×1500` (Portrait) and `1200×675` (Landscape) summary posters for any year or your all-time cinema profile.
- **Library, Watchlist, Reviews & Lists:** Searchable, sortable, paginated library with metadata filters, `TBA` watchlist handling, multiline review cards, and expandable Letterboxd lists.
- **Instant Live Demo Mode:** Explore the full dashboard immediately with 200+ pre-enriched sample films across 2025–2026 before uploading your own export.
- **Full Letterboxd Export Support:** Accepts complete Letterboxd `.zip` archives or individual `.csv` files (`watched.csv`, `diary.csv`, `ratings.csv`, `reviews.csv`, `watchlist.csv`, `profile.csv`, `comments.csv`, `likes/*.csv`, `lists/*.csv`). Automatically ignores `deleted/`, `orphaned/`, empty files, and OS duplicate filenames.
- **Bilingual EN / TR Support:** Independent native-authored English and Turkish UI copy across every screen, chart, localized country/genre name, compact date range, and PNG Recap Card.
- **Interactive Spotlight Product Tour:** Context-aware 5-step Landing and 5-step Dashboard walkthroughs with replayable Guide access.
- **Private Browser Storage & JSON Backups:** All parsing and rendering happen right in your browser, with one-click JSON backup export and import.

## Why ZIP Export Instead of a Letterboxd Username?

- **No open public API:** Letterboxd does not provide an open public API for full profile analytics.
- **RSS feed limits:** Public Letterboxd RSS feeds only expose your most recent ~50 diary and review entries.
- **Complete, instant & reliable:** Scraping public profile pages is slow, fragile, and misses private or complete export data. Your official Letterboxd `.zip` export loads 100% of your watched catalog, diary, ratings, reviews, watchlist, likes, and lists instantaneously in your browser.

## Optional TMDB Enrichment Setup

Letterboxd CSV exports do not include directors, production countries, genres, or runtimes. To unlock the **Directors, Countries & Genres** tab for your own library:

1. Create or sign into a free account at [themoviedb.org](https://www.themoviedb.org/).
2. Open **Settings → API** and request a free Developer key.
3. In BoxdLens, open **Settings** and paste either your **v4 Read Access Token (JWT)** or **v3 API Key** (auto-detected).
4. Start enrichment for a single year or your full catalog with pause, resume, and cancel controls.

Your key and saved film details stay right inside your browser.

## Local Development

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm test
npm run build
npm run preview
```

## Static Deployment

BoxdLens is a pure static SPA with zero backend dependencies.

- **Vercel:** Connect the repository, keep the Vite preset (`npm run build`, output directory `dist`), and deploy.
- **Cloudflare Pages:** Connect the repository, set build command to `npm run build` and build output directory to `dist`.
- **GitHub Pages:** Run `npm run build` (uses relative `./` asset paths automatically) and publish the `dist/` directory via GitHub Actions or `gh-pages`.

## License

MIT

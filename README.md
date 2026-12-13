# Philly Dining Lists

Interactive map and weighted meta-ranking of **83 Philadelphia-area restaurants** across five major dining guides and honors:

- **Philadelphia Magazine — 50 Best Restaurants (2026 Edition)**
- **MICHELIN Guide Philadelphia (Inaugural 2025 Selection)**
- **Eater 38 Philadelphia (Updated October 2026)**
- **James Beard Foundation Awards (2026 Winners, Finalists & Semifinalists)**
- **Craig LaBan Top 10 Restaurants (Philadelphia Inquirer, 2026)**

Includes the companion Excel workbook (`Philadelphia_Restaurant_Rankings_2026.xlsx`) with live customizable weights, clickable restaurant website links, and short descriptions.

## Features

- **Live Scoring Weights:** Adjust points for Eater 38, Michelin (1 Star / Selected / Bib Gourmand), Philly Mag 50 Best (max score + rank tier step), James Beard (Winner / Finalist / Semifinalist), and Craig LaBan Top 10 to re-rank restaurants in real time.
- **Interactive Vector Map & List View:** Leaflet + OpenFreeMap vector tiles (`dark` and `liberty` styles), color-coded cuisine groups, `"in view"` viewport filtering, nearest SEPTA/PATCO walk time, and a 15-column sortable table with `Score/$`.
- **Restaurant Cards & Shortlist:** Click any spot for cuisine, price, neighborhood, short description, official website link, directions, OpenTable search, and a shareable up-to-10 shortlist.

## Local Development

```bash
npm install
npm run dev
```

## Updating Restaurant Data from Excel

1. Edit or regenerate `Philadelphia_Restaurant_Rankings_2026.xlsx` via `build_philly_rankings.ps1`.
2. Export rows to JSON and rebuild `src/data/restaurants.js`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\export_excel_to_json.ps1
node .\scripts\geocode_and_build_data.mjs
```

## Deployment

- **Cloudflare Pages (GitHub auto-deploy):**
  - **Build command:** `npm run build`
  - **Build output directory:** `dist`
  - **Production branch:** `main`
- **Firebase Hosting:** `npm run build && npx -y firebase-tools@latest deploy --only hosting --project philly-dining`

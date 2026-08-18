# Loadpath web app

Phase 0 of Loadpath: manual logging of Project → Task → Step, with client-side routing and one shared store. No capture agent.

## Run

```powershell
cd Frontend\app
npm install
npm run dev
```

Opens at http://localhost:5173. Data is seeded from the original prototype (Riverside 220869, Maple Street 250817, Northfield 241203) and persisted in `localStorage`.

```powershell
npm test
npm run build
```

## Switch to the API

Once `Backend/` is running on port 8000:

```powershell
$env:VITE_USE_API="true"
npm run dev
```

Or `npm run dev:api`, which loads `.env.api`.

Vite proxies `/api` to `http://localhost:8000`.

## Screens

- `/work` — My Work
- `/projects` — project grid
- `/projects/:projectNumber` — Project History
- `/inbox` — suggested steps (empty until Phase 1)

Step detail is a modal opened with `?step=<id>`. Filters live in the query string (`q`, `project`, `tool`, `date`, `person`).

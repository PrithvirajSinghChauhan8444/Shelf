# Local Photos dashboard

React + TypeScript + Vite web dashboard for browsing, searching, and managing your local library. It talks only to the Go orchestration REST API (proxied at `/api` in development).

## Run

```bash
cd frontend/dashboard
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production bundle in dist/
npm run preview
```

The dev server proxies `/api` and `/healthz` to `http://127.0.0.1:8080`. Override the API origin with `VITE_API_BASE_URL` if needed.

## Layout

| Path | Responsibility |
| --- | --- |
| `src/lib/api.ts` | Typed REST client + `ApiError` handling for the orchestration contract |
| `src/types.ts` | Shared frontend types matching `backend/shared/data-contracts/api/api-contract.md` |
| `src/components/` | Search bar, search results, file browser, timeline, file details, status badge |
| `src/App.tsx` | Dashboard shell wiring status, files, search, and selection |
| `src/styles.css` | Dashboard styling (dark theme) |

## Contract

- `GET /api/v1/status`
- `GET /api/v1/files`
- `GET /api/v1/files/{id}`
- `GET /api/v1/search?q=...&limit=...&mode=hybrid|text|semantic`
- `POST /api/v1/thumbnails/regenerate`

The API is currently a scaffold: the UI shows empty/offline states gracefully and will light up as the orchestrator implements these endpoints.

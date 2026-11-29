# Simple Floorplan

A 2D floor plan editor for apartment renovation, in the browser. It has a **Plan** mode
(structure: artboards, rooms, walls, openings), a **Design** mode (furniture and tape),
and a **Views** mode (3D). A phone gets a read-only viewer. Cloud sync is optional, with a
Cloudflare Worker, D1 and R2.

## Quick start

```bash
npm install
npm run dev     # the app (Vite)
npm test        # the Vitest suite
npx tsc -b      # type check
```

To use cloud sync and the API locally, start the Worker on port 8788 in a second terminal:

```bash
npm run db:migrate:local
npm run dev:api
```

## Scripts

- `npm run dev` — Vite dev server for the app.
- `npm run build` — type check, then build into `dist/`.
- `npm run preview` — serve the built `dist/`.
- `npm test` — run the Vitest suite.
- `npm run lint` — run oxlint.
- `npm run db:migrate:local` — apply the D1 migrations to the local database.
- `npm run db:migrate:remote` — apply the D1 migrations to the remote database.
- `npm run dev:api` — build, then run the Worker on port 8788.
- `npm run deploy` — build, then deploy to Cloudflare.
- `npm run smoke` — API smoke test (`scripts/smoke.mjs`).
- `npm run sfp -- <command>` — the `sfp` CLI (`cli/sfp.mjs`).

## Deploy

A push to `main` deploys the live app with Cloudflare. Run the remote D1 migrations
before you push code that needs them:

```bash
npm run db:migrate:remote
```

## Documentation

- [`AGENTS.md`](AGENTS.md) — the rules of this project for agents.
- [`documentation/agent-guide.md`](documentation/agent-guide.md) — how the code is organized.
- [`documentation/how-to-add-models.md`](documentation/how-to-add-models.md) — how to add a
  furniture model in 2D and in 3D.
- [`public/llms.txt`](public/llms.txt) — the API description. The app serves it at
  `/llms.txt`.

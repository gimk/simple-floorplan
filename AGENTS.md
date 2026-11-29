# Simple Floorplan — rules for agents

Simple Floorplan is a web app to draw 2D floor plans for apartment renovation. It uses
Vite, React 19, TypeScript and Tailwind v4. Three modes: **Plan** (key `1`: artboards,
rooms, walls, openings, reference images), **Design** (key `2`: furniture and the tape
tool) and **Views** (key `3`: the 3D view). A phone (<768px) gets a read-only viewer in
`src/shell/mobile/`. The SVG canvas is in `src/canvas/`. The shared command layer is in
`src/core/`. Cloud sync is optional: a Cloudflare Worker in `functions/worker.ts`, D1 for
the project documents, R2 for the images. The `sfp` CLI is `cli/sfp.mjs`. The MCP server
is `functions/mcp.ts`. Units are cm and degrees. The x axis points right, the y axis
points down.

## Read first

- `documentation/agent-guide.md` — how the code is organized, and where to make a change.
- To add or change a furniture model (2D symbol and 3D solid):
  `documentation/how-to-add-models.md`.
- `public/llms.txt` — the API description. The app serves it at `/llms.txt`.

## Key rules

- Type check with `npx tsc -b`. Do not use `tsc --noEmit -p .`: `tsconfig.json` is a
  solution file of project references.
- Run `npm test` and `npm run lint` before a commit. Both must pass.
- A push to `main` deploys the live app. Do not push to `main` without a clear request.
- Run the remote D1 migrations (`npm run db:migrate:remote`) before a push that needs a
  new migration in `migrations/`.
- The UI is light **Béton & Verre** only. Do not add `dark:` classes, shadows, or rounded
  corners: `src/shell/panel/panel-audit.test.tsx` checks the sources.
- All units are cm and degrees. The geometry code uses cm everywhere.
- Tests sit next to the source, as `*.test.ts` or `*.test.tsx`.
- Never add a co-author line to a commit.

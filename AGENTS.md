## Tech Stack & Architecture

- TypeScript, Next.js 16.4.6 App Router, React 19, Tailwind CSS 4, and Webpack.
- React dashboard for CSV/Excel input and reporting. Browser Web Worker handles data processing; exports use ExcelJS and jsPDF.
- App Router handlers serve file inspection and Groq-backed analysis. No database or external state store.

## Project Map

- `app/page.tsx`, `app/layout.tsx`, `app/globals.css`: dashboard entry, root layout, styles. `app/api/{file-inspector,analyze}/`: route handlers.
- `components/archer-report-studio.tsx`: main report UI. `components/archer-*.tsx`: report tables/analysis. `components/data-input/`: file/paste input. `components/ui/`: primitives.
- `lib/archer-report.ts`, `lib/archer-workbook.ts`: report & workbook logic. `lib/archer-insights/`: analysis contracts, shaping, Groq client. `lib/export-{excel,pdf}.ts`: exports.
- `workers/data-processor.worker.ts`, `lib/worker-client.ts`, `types/dataset.ts`: Web Worker, client wrapper, dataset types.
- `tests/`: report tests, acceptance checks, browser coverage, and fixtures.

## Commands

- Dev: `npm run dev`. Typecheck: `npx tsc --noEmit` (prefer over `npm run build` unless build output is specifically requested).
- Scoped lint: `npm run lint -- <file-path>`.
- Targeted test: `node --test tests/archer-report.test.mjs` (or specific `.test.mjs` file). Never run the full test suite unless asked.

## Conventions & Gotchas

- Kebab-case filenames; `@/` for root-relative imports. Strict TypeScript (`noEmit`, bundler resolution). ESLint uses Next Core Web Vitals + TS rules.
- `.env*` is ignored. Local network dev origins are in `next.config.ts`.
- **Ignore legacy/fixture data:** Never read or search `app/(unused)depecrated/` or `tests/fixtures/` unless explicitly asked.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Token-Saving Guardrails

- **Override Next.js doc rule:** Only read `node_modules/next/dist/docs/` if touching Next.js routing, caching, or framework APIs—skip it for pure UI, worker, or `lib/` logic edits.
- Skip `node_modules/`, `.git/`, `dist/`, `.next/`, `out/`, `build/`, `coverage/`, and lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock*`).
- Use `rg --files` and `rg -n` with scoped paths/globs. Read specific line ranges (`sed -n`) instead of dumping whole files.
- Keep responses brief and code-focused; list only changed paths and verification results.

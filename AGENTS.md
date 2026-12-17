<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Engineering guide

Tapy is a local-first notepad calculator built with Next.js (App Router), TypeScript,
Tailwind CSS, shadcn/ui and Tauri (macOS). This guide applies to human and AI
contributors alike. Read [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md)
first.

## Verify before you finish

Run all four checks before declaring work complete:

```bash
npm run test        # Vitest — all unit and engine tests
npm run lint        # ESLint — no errors or warnings
npm run typecheck   # tsc --noEmit — strict type check
npm run build       # Next.js production build
```

Fix the cause of any failure; do not work around it.

## Where code belongs

- `src/engine/` — lexer, parser, evaluator and currency logic. Pure TypeScript, no
  React, covered by unit tests. **High-integrity zone:** never break calculation tests.
- `src/components/` — React UI grouped by feature. One responsibility per file; keep
  complex dialogs split into header, body and action parts. `components/ui/` holds the
  canonical shadcn primitives; do not hand-edit their accessibility logic.
- `src/hooks/` — React state, persistence and desktop integration.
- `src/lib/` — settings, i18n, auth, storage and utilities.
- `src/types/` — shared interfaces and discriminated unions.
- `src-tauri/` — the macOS desktop shell.

## Code standards

- **Strict TypeScript.** No `any`; prefer explicit interfaces, discriminated unions and
  type guards. Handle `null` and `undefined` explicitly and avoid non-null assertions
  unless the type system guarantees the value.
- **Small, named functions.** Extract branches into named helpers instead of adding
  another flag argument. Prefer guard clauses and early returns.
- **Real data only.** Do not add mock users, fake credentials, placeholder pages or
  invented numbers. Authentication and data features must fail closed when unconfigured.
- **Local first.** Guest data must work offline through `localStorage` or IndexedDB.
  Never require a network call for editing or calculation.
- **No dead code.** Delete superseded components, hooks and helpers in the same change.
- **Clean imports.** Use the `@/…` path alias. Group imports: React/Next, third-party,
  then internal.
- **i18n.** Every user-facing label resolves through the dictionaries in
  `src/lib/i18n/`. Do not leave mixed-language strings in components.
- **Design tokens.** Use semantic Tailwind tokens (`bg-background`, `text-foreground`,
  `text-muted-foreground`, `border-border/40`) instead of raw hex values. Keep the
  4/8-point spacing scale and 18–20px icons with 32px hit targets.
- **Persistence details.** Keep `autoSaveId="tapy-layout-storage"` on
  `ResizablePanelGroup`; do not combine transitions with percentage resizing on
  `ResizablePanel`.

## Security

- Never commit `.env` files, tokens, keys, signing certificates or real user data.
  `.env.example` is the only checked-in template and contains placeholders only.
- Only `NEXT_PUBLIC_*` values belong in client code. A Supabase `service_role` key must
  never appear in the repository.
- Authorization is enforced by Supabase row-level security in `supabase/migrations/`,
  never by client-side checks. Use `TO authenticated` plus an ownership predicate.
- Features behind `NEXT_PUBLIC_ACCOUNTS` are disabled in the 1.0 build. Keep their
  offline behavior failing closed.

## Releases

- The version lives in `release.json`; `package.json` and `src-tauri/tauri.conf.json`
  mirror it. `npm run release:check` validates the copies and the landing manifests.
- Do not commit DMG files. `public/downloads/latest.json` only; release assets live on
  GitHub Releases.
- Do not run `npm run deploy` as a release step; it rebuilds the desktop app.
- Keep locale-independent, focused changes and follow the existing naming and style.

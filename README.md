# Tapy

**The notepad calculator that does the math while you type.**

[![CI](https://img.shields.io/github/actions/workflow/status/leonhelfinger/tapy/ci.yml?branch=main&style=flat-square&label=CI&labelColor=1c2430)](https://github.com/leonhelfinger/tapy/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-3b4757?style=flat-square&labelColor=1c2430)](LICENSE)
[![Version 1.1.0](https://img.shields.io/badge/version-1.1.0-3b4757?style=flat-square&labelColor=1c2430)](RELEASE_NOTES_1.1.0.md)

[Website](https://gettapy.com) · [Open the web app](https://app.gettapy.com/app) · [Docs](https://gettapy.com/docs) · [Download for macOS](https://github.com/leonhelfinger/tapy/releases/latest)

![Tapy showing the Monthly Budget sheet — a real 2880×1800 capture of the macOS app](public/media/hero-en.webp)

| Natural-language math                                                                             | Variables & line references                                                                              |
| :------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------- |
| ![Tapy Quick Math sheet mixing plain-language labels and arithmetic](public/media/card-1-en.webp) | ![Tapy Monthly Budget sheet with named variables and line references](public/media/card-2-en.webp)       |
| **Currencies & crypto**                                                                           | **Percentages & tax**                                                                                    |
| ![Tapy Trip & Currency sheet converting EUR, GBP and BTC](public/media/card-3-en.webp)            | ![Tapy Freelance Invoice sheet calculating subtotal, tax and invoice total](public/media/card-4-en.webp) |

Real captures of the macOS app from the reproducible pipeline in
[`scripts/capture-marketing.mjs`](scripts/capture-marketing.mjs). A 6.4 s live-recalculation loop is
available as [`docs/assets/hero-en-loop.webp`](docs/assets/hero-en-loop.webp) (animated WebP, 17 KB).

<details>
<summary>Motion: 6.4 s live-recalculation loop</summary>

![Tapy recalculating the Monthly Budget as gross income changes from 5,200 to 6,200 USD](docs/assets/hero-en-loop.webp)

</details>

Tapy is a local-first notepad calculator for people who think in lines. Write notes, variables and
math in the same buffer; every result appears beside its line as you type. It runs in the browser
and as a native macOS app.

## Highlights

- **Line-by-line calculation** — plain notes and expressions share one document, with a synchronized
  result column.
- **Variables, line references and sums** — name a value with `rate = 65`, reuse it below, point at
  earlier lines with `line 1` or `prev`, and total with `sum`.
- **Natural percentages** — `20% of 150`, `total + 8.25%` and chained adjustments work without
  special syntax.
- **33 currencies, offline by default** — 30 fiat currencies plus BTC, ETH and SOL, using reference
  rates bundled with the release.
- **Organized locally** — sheets, folders, tabs, version history and trash live on the device:
  browser storage on the web and Application Support in the macOS app.
- **Notebook folders** — keep sheets as `.tapy` files in a folder you choose, including iCloud
  Drive on macOS. Chromium can connect a local folder; other browsers use a browser Notebook
  with ZIP export/import.
- **Nine languages** — English, German, Spanish, French, Italian, Portuguese, Chinese, Japanese
  and Indonesian.
- **No account required** — no telemetry, no tracking and no cloud dependency in 1.1. Account,
  sharing and sync code is feature-flagged off for this release.

## Architecture

`src/engine/` is a pure, React-free TypeScript pipeline — lexer → parser → evaluator → currency layer — with no DOM dependencies and Vitest coverage.
Next.js 16, React 19, Tailwind CSS 4 and shadcn/ui render the web editor; Tauri 2 wraps the macOS build.
By default, sheets and settings stay local: browser storage on the web and Application Support on
macOS. An optional Notebook stores `.tapy` files in a folder you choose.
Playwright covers Chromium, WebKit and mobile.
CI (`.github/workflows/ci.yml`) runs lint, strict typecheck, Vitest, build and E2E; `.github/workflows/release.yml` is the manual macOS arm64 desktop-bundle build.

## Getting started

Requirements: Node.js 20.9 or newer and npm. Building the macOS app additionally needs Rust 1.90+
and the Tauri prerequisites.

```bash
npm ci
cp .env.example .env.local   # optional — the local-only app runs without it
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and start typing. The editor is served at `/`
and `/app`; `app.html` is the desktop entry point.

`.env.example` documents the optional Supabase connection and build-time feature switches. Never
commit `.env.local` or any real credentials.

### Scripts

| Command                 | Purpose                                           |
| ----------------------- | ------------------------------------------------- |
| `npm run dev`           | Start the Next.js development server              |
| `npm run build`         | Production static export into `out/`              |
| `npm run test`          | Run the Vitest unit and engine tests              |
| `npm run test:e2e`      | Run the Playwright end-to-end tests               |
| `npm run lint`          | Run ESLint                                        |
| `npm run typecheck`     | Strict TypeScript check (`tsc --noEmit`)          |
| `npm run format`        | Format with Prettier                              |
| `npm run desktop:dev`   | Run the Tauri macOS app in development            |
| `npm run desktop:build` | Build the macOS app bundle                        |
| `npm run release:check` | Validate version and release metadata consistency |

Captures are regenerated from the real app UI with `node scripts/capture-marketing.mjs`; the
required local tooling is documented at the top of that file.

## Repository layout

| Path                 | Responsibility                                                    |
| -------------------- | ----------------------------------------------------------------- |
| `src/engine/`        | Pure lexer, parser, evaluator and currency logic — no React       |
| `src/components/`    | UI components grouped by feature; `ui/` holds shadcn primitives   |
| `src/hooks/`         | State, persistence and desktop integration hooks                  |
| `src/lib/`           | Settings, i18n, auth, storage and utility modules                 |
| `src/types/`         | Shared TypeScript types                                           |
| `src/app/`           | Next.js App Router routes: editor, API health, legal pages        |
| `src-tauri/`         | Tauri 2 desktop shell (macOS)                                     |
| `public/media/`      | Real hero, loop and feature captures from the marketing pipeline  |
| `docs/assets/`       | README motion loop derived from the real capture                  |
| `scripts/`           | Icon setup, capture pipeline, release checks and build automation |
| `.github/workflows/` | CI hard gate and manual macOS release build                       |
| `e2e/`               | Playwright end-to-end scenarios                                   |

## Verification

Before opening a pull request, run:

```bash
npm run test
npm run lint
npm run typecheck
npm run build
```

For user-interface changes, also run `npm run test:e2e`. Keep the calculation engine's unit tests
green: `src/engine/` is the highest-integrity part of the codebase.

## Security and privacy

Tapy is local-first. Sheets and settings stay on the device unless you explicitly use an enabled
online feature or place a Notebook folder in a synced location such as iCloud Drive; the default
1.1 build has accounts, sync, sharing and live data gated off. Database
access is protected with row-level security; the policies live in `supabase/migrations/`.

If you find a vulnerability, please report it privately through GitHub's security advisory flow —
see [SECURITY.md](SECURITY.md). Do not open a public issue for security reports.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) for
the engineering conventions and verification steps.

## License

[MIT](LICENSE) © 2026 Tapy

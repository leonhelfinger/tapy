# Tapy

**The notepad calculator that does the math while you type.**

Tapy is a local-first notepad calculator for people who think in lines. Write notes,
variables and math in the same buffer; the result of every line appears beside it as
you type. It runs in the browser and as a native macOS app.

[Website](https://gettapy.com) · [Open the web app](https://gettapy.com/app) · [Docs](https://gettapy.com/docs) · [Download for macOS](https://github.com/leonhelfinger/tapy-app/releases/latest)

![Tapy — the notepad calculator that does the math while you type](public/og.png)

## Highlights

- **Line-by-line calculation** — plain notes and expressions in one document, with a
  synchronized result column.
- **Variables, line references and percentages** — `rate = 65`, `prev * 2`,
  `total + 8.25%`, `sum`.
- **33 currencies** — 30 fiat currencies plus BTC, ETH and SOL, using the rates bundled
  with the release. Offline by default.
- **Organized locally** — sheets, folders, tabs, version history and trash live on the
  device (browser storage on the web, Application Support on macOS).
- **Nine languages** — English, German, Spanish, French, Indonesian, Italian, Japanese,
  Portuguese and Chinese.
- **No account required** — no telemetry, no tracking and no cloud dependency in 1.0.
  The account, sharing and sync code is feature-flagged off for this release.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · shadcn/ui ·
Tauri 2 · Vitest · Playwright

## Getting started

Requirements: Node.js 20.9 or newer and npm. Building the macOS app additionally needs
Rust 1.90+ and the Tauri prerequisites.

```bash
npm ci
cp .env.example .env.local   # optional — the local-only app runs without it
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and start typing. The editor is
served at `/` and `/app`; `app.html` is the desktop entry point.

`.env.example` documents the optional Supabase connection and build-time feature
switches. Never commit `.env.local` or any real credentials.

### Scripts

| Command                 | Purpose                                             |
| ----------------------- | --------------------------------------------------- |
| `npm run dev`           | Start the Next.js development server                |
| `npm run build`         | Production static export into `out/`                |
| `npm run test`          | Run the Vitest unit and engine tests                |
| `npm run test:e2e`      | Run the Playwright end-to-end tests                 |
| `npm run lint`          | Run ESLint                                          |
| `npm run typecheck`     | Strict TypeScript check (`tsc --noEmit`)           |
| `npm run format`        | Format with Prettier                                |
| `npm run desktop:dev`   | Run the Tauri macOS app in development              |
| `npm run desktop:build` | Build the macOS app bundle                          |
| `npm run release:check` | Validate version and release metadata consistency   |

## Repository layout

| Path                   | Responsibility                                                        |
| ---------------------- | --------------------------------------------------------------------- |
| `src/engine/`          | Pure lexer, parser, evaluator and currency logic — no React           |
| `src/components/`      | UI components grouped by feature; `ui/` holds shadcn primitives       |
| `src/hooks/`           | State, persistence and desktop integration hooks                      |
| `src/lib/`             | Settings, i18n, auth, storage and utility modules                     |
| `src/types/`           | Shared TypeScript types                                               |
| `src/app/`             | Next.js routes: editor and legal pages                                |
| `supabase/migrations/` | Database schema and row-level security policies                       |
| `src-tauri/`           | Tauri desktop shell (macOS)                                           |
| `scripts/`             | Build, release and verification automation                            |
| `e2e/`                 | Playwright scenarios                                                  |

## Verification

Before opening a pull request, run:

```bash
npm run test
npm run lint
npm run typecheck
npm run build
```

Keep the calculation engine's unit tests green: `src/engine/` is the highest-integrity
part of the codebase.

## Security and privacy

Tapy is local-first. Sheets and settings never leave the device unless you explicitly
use an enabled online feature. Database access is protected with row-level security;
the policies live in `supabase/migrations/`.

If you find a vulnerability, please report it privately — see [SECURITY.md](SECURITY.md).
Do not open a public issue for security reports.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and
[AGENTS.md](AGENTS.md) for the engineering conventions and verification steps.

## License

[MIT](LICENSE) © 2026 Tapy

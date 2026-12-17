# Contributing to Tapy

Thanks for your interest in Tapy. Bug reports, documentation fixes and thoughtful pull
requests are welcome.

## Getting set up

```bash
npm ci
npm run dev
```

See [README.md](README.md) for requirements, environment variables and the repository
layout. The default build is local-first and needs no backend.

## Before you open a pull request

Run the full check set:

```bash
npm run test
npm run lint
npm run typecheck
npm run build
```

For user-interface changes, also run the Playwright suite (`npm run test:e2e`) and
include a screenshot or a short description of what changed.

## What makes a good change

- Keep the focus tight and explain **why** in the pull request description.
- Add or update a test for a behavior change. The engine suite in
  `src/__tests__/engine.test.ts` is the safety net for calculation logic.
- Follow the conventions in [AGENTS.md](AGENTS.md): strict TypeScript, small named
  functions, no mock data, no secrets and user-facing text through
  `src/lib/i18n/`.
- Do not commit build output, `.env` files, DMG files or local editor settings.

## Reporting bugs

Open an issue with steps to reproduce, the expected result and what actually happened.
For security issues, follow [SECURITY.md](SECURITY.md) instead of opening a public
issue.

## License

By contributing you agree that your contribution is licensed under the repository's
[MIT License](LICENSE).

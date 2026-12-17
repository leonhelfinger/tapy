# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |
| < 1.0   | No        |

## Reporting a vulnerability

Please report security issues privately through GitHub's **Report a vulnerability**
button on this repository's Security tab (private security advisories). Do not open a
public issue for a vulnerability.

Include a short description, affected version or commit, reproduction steps and the
impact you expect. We aim to acknowledge reports within a few days.

## Scope

In scope:

- the web app in this repository;
- the macOS desktop shell in `src-tauri/`;
- Supabase migrations in `supabase/migrations/` (especially row-level security).

Out of scope: findings that require a compromised device, a leaked publishable key
(these are public by design), missing security headers without a demonstrated impact and
automated scanner output without a reproducible case.

## Handling secrets

- Never commit `.env` files, access tokens, private keys or signing certificates.
- `.env.example` is the only checked-in environment template and contains placeholders.
- Only `NEXT_PUBLIC_*` values belong in the client bundle. Never expose a Supabase
  `service_role` key or another project secret there.
- Use Supabase's row-level security for authorization; never rely on client checks.

If a secret is exposed, revoke it first, then remove it from the affected history.

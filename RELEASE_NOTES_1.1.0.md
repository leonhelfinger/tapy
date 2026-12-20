# Tapy 1.1.0 — 20. Dezember 2026

Tapy 1.1 adds Notebook folder sync and a thorough data-safety pass. It is still a
local-first notepad calculator: your sheets live on your own Mac or in your
browser, and with Notebook they are plain `.tapy` files in a folder you choose.

## Notebook: your sheets as `.tapy` files

- **Folder sync on macOS.** Keep sheets as `.tapy` files in a folder you choose,
  including an iCloud Drive folder. Edits write through to that folder, and Tapy
  reopens the saved folder on the next launch.
- **Conflict copies instead of silent overwrites.** If another device changed a
  sheet, Tapy shows a conflict you can view, then keep yours, use the copy, or
  archive it.
- **Chromium web.** Connect a Notebook folder with the File System Access API.
  If the browser revokes permission, the Notebook can reconnect to the same folder.
- **Safari, Firefox and mobile.** A browser Notebook lives in IndexedDB and is
  always labelled "Stored in browser · not synced". Export and import a Notebook
  ZIP to back it up or move it between browsers.
- Notebook ZIP import and export also round-trip metadata, trash, history and
  settings; the Settings UI reports the actual storage state.

## Data safety

- Workspaces synchronize across open tabs; a stale tab no longer overwrites a
  newer edit from another tab.
- When browser storage is full, a persistent warning appears with a recovery
  backup download instead of failing silently.
- History restore snapshots the version being replaced first, so an accidental
  restore can be undone.
- A corrupt workspace is preserved, can be downloaded raw, and is reset only after
  explicit confirmation.
- A new full workspace backup format (v1) round-trips sheets, folders, tags, trash,
  history, settings and tombstones.

## Engine and UX

- Locale-aware number grammar for English, German and Swiss German.
- Correct `%` spacing, `in` currency-conversion precedence, and `SUM` accumulator
  behaviour.
- Copy raw values directly from the result column.
- Nine-language interface polish: engine errors, history/search, `html lang`,
  composer labels, sheet actions and Settings.
- Responsive mobile composer and Settings; row rename, keyboard command search,
  sort order and automatic backups now work reliably.
- Small fixes: line-reference spacing, scientific notation (`1e3`), explicit errors
  for date-like literals, safer file drop, and error-boundary recovery from the
  current workspace storage.

## Entry points

- The website is [gettapy.com](https://gettapy.com); the web app is
  [app.gettapy.com/app](https://app.gettapy.com/app). Old app links redirect to the
  new entry point.
- Accounts, cloud sync, sharing and live exchange rates remain off by default in
  1.1. Notebook folder sync is file-based (locally, or through a folder you place
  in iCloud Drive); it is not a Tapy account service.

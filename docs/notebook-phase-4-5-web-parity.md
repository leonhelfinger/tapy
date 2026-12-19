# Notebook Phase 4 & 5 — Web Parity

This document describes the Chromium File System Access adapter, the
Safari/Firefox/mobile IndexedDB fallback, ZIP export/import, and the unified
Settings → Notebook UI. It also records the manual browser QA checklist and
the browser quirks found while building it.

The Phase 0/1 `.tapy` format and manifest schema are unchanged. Tauri imports
remain lazily loaded, so the web build never executes Tauri IPC.

## Runtime model

`src/lib/notebook/notebook-runtime.ts` detects one of three runtimes at
session initialization:

| Runtime     | Detection                                                             | Folder access                    | Storage                                                            |
| ----------- | --------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------ |
| `tauri`     | `window.__TAURI_INTERNALS__`                                          | Native picker + runtime fs scope | `.tapy/` folder on disk / iCloud Drive                             |
| `fsa`       | `"showDirectoryPicker" in window` and it is a function                | File System Access API           | User-selected folder, handle persisted in IndexedDB                |
| `indexeddb` | otherwise (Safari, Firefox, mobile web, unsupported/private contexts) | None                             | Browser IndexedDB, honest label **Stored in browser · not synced** |

The session (`notebook-session.ts`) is now provider-agnostic: a
`NotebookActivationSource` carries `{backend, adapter, folderName, folderPath?,
fsaHandle?}`. Tauri, FSA and IndexedDB all flow through the same
`activateSource` → `NotebookRepository` → `workspaceFromNotebook` /
`follow-up write-through` pipeline. There is no second implementation of
migration, conflict copies, tombstones, history, manifest or folder/tag sync.

`NotebookFolderMonitor` was extracted to its own generic module and polls with
a separate repository so the active baseline still produces conflict copies
when local edits race an external change (Phase 2 behavior is preserved for
all backends).

## Chromium File System Access adapter

`src/lib/notebook/fsa-notebook-adapter.ts` implements `NotebookAdapter` over
`FileSystemDirectoryHandle`:

- `window.showDirectoryPicker({mode:"readwrite", id:"tapy-notebook"})` selects
  and grants a folder. Cancelling the picker returns `null` without an error.
- The directory handle is stored in IndexedDB (`tapy-notebook-web-v1` →
  `handles` store, key `active-fsa-directory`). It is never put into
  localStorage. The small active-backend config (`kind`, `folderName`) is in
  `tapy.notebook.config.v1`; legacy Phase 2 path-only configs still normalize
  to `kind:"tauri"`.
- On launch/reload, `queryPermission({mode:"readwrite"})` runs first. If it
  returns `prompt`/`denied`, the session enters the **reconnect** phase without
  loading, throwing, clearing the on-screen workspace or removing the saved
  handle. The persistent notice + Settings show **Reconnect folder**.
- `requestPermission` runs only from the Reconnect button click (the API
  requires a user gesture). If granted, loading resumes; if denied, the banner
  explains how to allow it or choose another folder / switch local.
- A window-focus listener checks `queryPermission` while active. Permission
  loss stops the monitor, invalidates its generation (so an in-flight poll
  cannot flip the banner back to active), and enters reconnect.
- If the user edits while disconnected, sync queues pause. On Reconnect the
  local differences are flushed against the old baseline first: clean external
  state is adopted after sync; if the external file changed too, a normal
  conflict copy is produced and the local workspace stays on screen. A fresh
  monitor is started without discarding that workspace.
- `writeFileAtomic` uses `createWritable()` (Chrome's swap-file replacement;
  the API has no rename/move primitive). `createFileExclusive` uses an
  exists-check + create (best effort; File System Access has no atomic
  `createNew`). File names are still disambiguated by the Phase 1 helpers.
- Errors map to `FsaNotebookError` codes: `not-found`, `not-directory`,
  `permission-denied`, `permission-prompt`, `invalid-path`, `unknown`.
  Permission errors are `retryable`; the repository maps them to
  `unavailable`, which the session translates into **Reconnect folder** for
  FSA backends.
- `fsa` is a capability label, not a promise that every Chromium surface can
  show a picker (headless, embedded webviews and some managed policies restrict
  it). Cancellation and missing pickers fall back cleanly; real pickers need a
  secure context (HTTPS or localhost) and a user gesture.

## Safari / Firefox / mobile fallback

`src/lib/notebook/web-fallback-notebook.ts` exposes
`IndexedDbNotebookAdapter`, implementing the same `NotebookAdapter` contract:

- Full `.tapy` tree stored in IndexedDB database `tapy-notebook-web-v1` →
  `files` store keyed by POSIX path. Writes are transactions; replacement
  (ZIP import) is one atomic `clear` + `put` transaction. `createFileExclusive`
  checks and inserts in one readwrite transaction.
- No folder access is implied. The UI pins the label
  **Stored in browser · not synced** (translated in all 9 locales) in Settings
  (local and active states) and as a neutral sidebar indicator without a green
  sync dot. WebKit/Firefox never show an iCloud/folder claim.
- Falling back is explicit: the user chooses **Migrate Workspace to Browser
  Storage** or **Create Empty Browser Notebook**; local mode is otherwise
  unchanged. Data is not silently moved into IndexedDB.
- The Notebook tree in IndexedDB is canonical. Tapy's existing reactive
  workspace store still mirrors the active workspace into localStorage (and
  can show its existing quota warning), but `commitWorkspaceState` still
  notifies listeners after a quota failure, so the debounced write-through
  continues to save the full note bodies/history to IndexedDB; reload restores
  from IndexedDB. The tree is therefore not limited to the ~5 MB localStorage
  quota. The pre-migration local backup snapshot itself is still the Phase 2
  localStorage snapshot; if it cannot be written, switching aborts with an
  error instead of proceeding without a backup.
- After **Switch to Local Storage**, browser files remain; **Open Browser
  Notebook** reappears when a browser manifest is still present. The first
  local backup snapshot is kept until explicitly cleared (subsequent
  open/migrate/import actions do not overwrite it).
- ZIP import creates/replaces a browser-stored notebook (never a folder-backed
  notebook). A corrupt/unsupported archive is rejected before validation
  succeeds and before any IndexedDB transaction starts.

## ZIP export/import

`src/lib/notebook/notebook-zip.ts` uses `fflate` (small, zero native deps) and
emits/consumes the exact folder layout:

```
.tapy/notebook.json
.tapy/tombstones.json
.tapy/history/<sheet-id>.jsonl
.tapy/conflicts/<conflict>.tapy
.tapy/conflicts/archive/<conflict>.tapy
.tapy/trash/<note>.tapy
<note>.tapy
```

- Export collects only allowed `.tapy` layout files from the active adapter
  (Tauri, FSA or IndexedDB). Suggested file name: `<folder or "Browser
Notebook">.zip`. Both Chromium and fallback show **Export Notebook (.zip)**
  when a notebook is active.
- Import is web-only. **Import Notebook (.zip)** opens a hidden file input
  (portaled outside the Settings dialog so existing backup selectors stay
  unambiguous), reads bytes, and calls `importNotebookZipToBrowser`.
- Strict validation happens before any write:
  1. Byte cap 32 MB; at most 5000 entries; max 16 MB per entry; 64 MB total
     uncompressed.
  2. A raw central-directory preflight checks EOCD/central/local signatures,
     single-disk layout, no ZIP64, no encryption, only store/deflate
     compression, UTF-8 names, no absolute/backslash/`..`/`.`/control-character
     paths, case-insensitive duplicate rejection, and an exact path allow-list.
  3. Extraction via `fflate.unzipSync` (typed UTF-8 decode); then the tree is
     loaded through a fresh `MemoryNotebookAdapter` + `NotebookRepository`.
     Manifest, every active/trashed note, every conflict `.tapy` file,
     tombstones and history JSONL lines (`skippedLines === 0`) are validated.
     Duplicate sheet IDs and repository issues abort.
  4. Only then is the current workspace snapshotted into the local backup and
     the browser IndexedDB files store replaced in one atomic transaction.
- `__MACOSX/` and `.DS_Store` entries are ignored (common when macOS Finder
  creates the archive). A wrapper folder around `.tapy/` is **not** supported:
  the archive root must be the Notebook tree; zip the contents, not the parent
  folder. macOS/ZIP paths with backslashes are rejected rather than guessed.
- Failure messages are explicit (`Import failed — existing data was not
changed. <reason>` in the ZIP controls). A bad import leaves the active
  notebook, IndexedDB tree, local workspace and local backup untouched.

## Unified Settings UI

`NotebookSettingsSection` branches on runtime/capability, not on "desktop":

- **Desktop (Tauri):** description + Open/Create folder flow (same native
  picker, iCloud Drive, relink/backup controls as Phase 2). ZIP controls are
  hidden. No desktop-only placeholder.
- **Chromium (FSA):** File System Access description, Choose Notebook Folder,
  pending open/migrate/create card, active folder name (no fake filesystem
  path), reconnect/relink/unavailable recovery, Export/Import ZIP controls.
- **Fallback (IndexedDB):** fallback description + **Stored in browser · not
  synced** label, browser migrate/create/open actions, Export/Import ZIP
  controls.
- If a Chromium session imports or opens a browser-stored notebook while FSA
  is available, the active backend label is still **Stored in browser · not
  synced**; folder and browser storage never imply each other.
- Sidebar indicator: active folder name with green dot only for Tauri/FSA;
  browser storage shows a hard-drive icon + not-synced label and no green dot;
  reconnect/relink/unavailable show amber warning icon + label.
- Persistent editor notice covers reconnect, relink, temporary unavailable,
  and active sync error; its primary action is **Reconnect folder** for FSA
  permission loss and **Re-link Folder…** for missing folders.
- Conflict banner and its View / Keep Mine / Use Copy / Archive actions are
  unchanged and use the same session/repository across all backends.
- New strings are translated in all 9 locale files (`en,de,es,fr,it,pt,zh,ja,id`).

## Browser quirks observed

- **Safari/WebKit and Firefox:** no `showDirectoryPicker`; runtime detection
  cleanly chooses IndexedDB fallback. WebKit E2E confirms fallback label,
  IndexedDB migration, ZIP download and file-input import work. Mobile layout
  has no sidebar; the honest label remains in Settings.
- **Chromium headless:** a native folder picker cannot be driven. E2E mocks
  `showDirectoryPicker` to test the FSA capability UI and picker cancellation
  (AbortError); real picker permission flows are covered by adapter/session
  unit tests with mocked handles.
- **File System Access permissions:** `requestPermission` must be called from a
  user gesture. It is never called from polling/focus; focus only queries and
  surfaces the reconnect banner. Secure context (HTTPS/localhost) is required.
- **File System Access handles:** these live only in IndexedDB (structured
  clone). If the browser/profile clears that store while localStorage config
  remains, launch enters relink (missing handle) instead of crashing.
- **File System Access primitives:** no rename/exclusive-create. `createWritable`
  is used as Chrome's swap-based write; conflict copies use exists + create.
  Chromium may still report the folder handle after external deletion; that
  surfaces as a missing manifest → relink.
- **IndexedDB:** fallback data is per browser profile and can be cleared by
  site data clearing/private windows; the UI says "Stored in browser" and ZIP
  export is the backup/move path. Not synced across tabs except through
  existing store/cross-tab behavior; polling handles adopted changes.
- **ZIPs from Finder:** often include `__MACOSX/` and `.DS_Store`; tolerated and
  skipped. Parent-folder-wrapped ZIPs are rejected by the strict root layout.
- **Playwright selector collision:** the new hidden ZIP input initially broke
  existing `dialog.locator('input[type="file"]')` backup tests. It is rendered
  through `createPortal(..., document.body)` outside the Settings dialog so
  existing selectors remain unique.

## Manual QA checklist

### A. Chromium / Edge desktop (FSA)

- [ ] Open Settings → General → Notebook: FSA description, **Choose Notebook
      Folder…**, Export hidden (no active), Import visible. No desktop-only
      message.
- [ ] Pick an empty folder → pending card → **Migrate Workspace Here**;
      active folder name shows without path; edits write through; reload
      auto-reopens (permission granted).
- [ ] In Chrome site settings, reset the folder permission for the app origin
      and reload: **Reconnect folder** banner appears, sheets stay on screen
      and local edits remain possible. Click **Reconnect folder** and allow:
      edits made while disconnected persist (or appear as a conflict copy if
      the external file changed too).
- [ ] Deny reconnect: banner stays, workspace intact; choose another folder
      or Switch to Local Storage works. Switch back and relaunch: no crash.
- [ ] External edit in another app then edit before poll → conflict banner;
      View / Keep Mine / Use Copy / Archive unchanged.
- [ ] Export ZIP; unzip shows exact `.tapy` layout (manifest, tombstones,
      notes, history, conflicts, trash).
- [ ] Import a modified ZIP: browser-stored notebook becomes active and shows
      **Stored in browser · not synced**; folder notebook files untouched.
      Import a corrupt/unsupported ZIP: red error, existing browser notebook
      and workspace unchanged.

### B. Safari / Firefox / mobile web (IndexedDB)

- [ ] Open Notebook Settings: fallback description + **Stored in browser · not
      synced**; no folder button; Migrate/Create browser actions + Import.
- [ ] Migrate Workspace to Browser Storage → label stays visible, sidebar
      indicator shows hard-drive icon + not-synced label (desktop) with no
      green dot.
- [ ] Edit, close/reopen Settings, reload the page: edit persists in
      IndexedDB and the notebook auto-reopens; label remains honest.
- [ ] Export ZIP → import a modified ZIP → content updates; import a corrupt
      file → clear error and existing content unchanged.
- [ ] Switch to Local Storage → **Open Browser Notebook** is offered; opening
      restores browser-stored content. Clear Local Backup only via explicit
      button; earlier local backup is retained across switches.
- [ ] Mobile 390px: Settings story and ZIP flow work; no sidebar/desktop-only
      claim. Browser storage cleared externally → local mode remains usable.

### C. Cross-platform round-trip

- [ ] macOS/Tauri or Chromium FSA folder → Export ZIP → Safari/Firefox fallback
      Import: notes, folders, tags, trash, history, tombstones and conflict
      copies appear identically. (Phase 2 `.tapy` schema unchanged.)
- [ ] Fallback Export ZIP → import in another browser or open as a folder
      after unzipping into an empty directory: same tree opens in Chromium/Tauri.
- [ ] Trash/restore, folder/tag creation, history append and conflict copies
      still work through the shared session/repository path.

## Automated verification (final tree)

- `npm run lint` — pass
- `npm run typecheck` — pass
- `npm run test` — **61 files / 439 tests passed**
  - New Phase 4/5 suites: runtime capability (3), IndexedDB fallback (4), FSA
    adapter with mocked handles/permissions/external conflict (5), ZIP
    round-trip/rejection (5), web session FSA reconnect + fallback + ZIP +
    corrupt import (3)
- `npm run test:e2e` — **52 passed / 29 skipped** (81 tests; fallback ZIP flow runs Chromium, WebKit and mobile; mocked FSA capability check runs desktop Chromium; FSA case skipped on WebKit/mobile)
- `npm run build` — pass (web static build)

Physical three-browser manual QA was not executed interactively in this
environment; automated WebKit/Chromium/mobile Playwright plus adapter mocks
cover the flows above.

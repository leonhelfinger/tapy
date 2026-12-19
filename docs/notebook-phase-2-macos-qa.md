# Notebook Phase 2 — macOS folder adapter & iCloud Drive QA

This document records the macOS filesystem permission model and the manual
checks for the Phase 2 Notebook MVP. The implementation still serves the
current local-storage workspace exactly as before when no Notebook is active.

## Wiring

- `@tauri-apps/plugin-fs` (JS `2.8.0`) and `tauri-plugin-fs` (Rust `2.7.1`)
  are registered in `src-tauri/src/lib.rs`.
- `capabilities/default.json` grants **only the fs commands used**:
  `allow-read-text-file`, `allow-write-text-file`, `allow-read-dir`,
  `allow-mkdir`, `allow-remove`, `allow-rename`, `allow-stat`, `allow-exists`.
  There is no static `fs:scope` allowance.
- When the native folder dialog returns a folder — or when a persisted
  folder path is reopened — the frontend calls the `allow_notebook_folder`
  Rust command **before** any fs operation. That command adds the selected
  folder to the plugin's runtime scope recursively
  (`app.fs_scope().allow_directory(path, true)`). Paths outside `$HOME`
  (external volumes, network mounts) work the same way.
- The runtime fs scope is intentionally in-memory: on every launch the
  persisted path is re-allowed before loading. Paths are stored in
  localStorage (`tapy.notebook.config.v1`); this is enough for the current
  unsandboxed app build.
- The native picker uses the already-installed dialog plugin
  (`dialog:default`). A user can choose a local folder or an iCloud Drive
  folder such as
  `~/Library/Mobile Documents/com~apple~CloudDocs/Tapy Notebook`.

### What writes through while a Notebook is active

- Sheet content/title, folder assignment, tags, pinned/favorite, trash/restore,
  new sheets and permanent deletes (tombstones) are written through to the
  notebook tree. The workspace is the debounced editor cache; the folder is
  canonical while active.
- New/restored history entries append to `.tapy/history/<id>.jsonl`
  (chronological, capped at 15), and trashed notes move between the root and
  `.tapy/trash/` so a restore after migration reloads as active.
- Folder and tag definitions are written back to `.tapy/notebook.json` when
  they change in the workspace.
- External changes are picked up on window focus and a light 12 s poll. A
  clean workspace adopts the loaded snapshot; a pending local edit keeps its
  baseline so its next save produces a conflict copy instead of overwriting
  the external file. The monitor polls with a separate repository so merely
  looking at an external change never clears the conflict baseline.
- The first successful poll uses the just-loaded snapshot as its baseline, so
  a change made before the first poll is detected too.

### Entitlements / App Sandbox note

The current build has **no App Sandbox entitlement** (there is no
entitlements plist and `bundle.macOS` only sets `minimumSystemVersion`), so
the user-selected path + runtime scope is sufficient. Before shipping a
sandboxed or Mac App Store build:

1. Enable App Sandbox and add
   `com.apple.security.files.user-selected.read-write` (and, if using
   security-scoped bookmarks, `com.apple.security.files.bookmarks.app-scope`).
2. Replace the plain persisted path with a security-scoped bookmark and
   call `startAccessingSecurityScopedResource` while the notebook is open.
   The current path string is **not** a security-scoped bookmark.
3. If distributing through iCloud containers, add the relevant iCloud
   container entitlements; a user-selected folder inside iCloud Drive can
   still be used with user-selected read/write access on its own.
4. Re-test the initial permission prompt and the evicted-file flow after
   signing/notarizing.

### macOS TCC / folder permissions

- The first access to protected locations (`Desktop`, `Documents`,
  `Downloads`, removable/network volumes) can show a macOS Privacy & Security
  prompt. Allow Tapy; if it was denied, re-enable it under **System Settings
  → Privacy & Security → Files & Folders**.
- `permission-denied` errors are surfaced in Settings; re-link or retry after
  changing the permission.
- iCloud Drive content lives under
  `~/Library/Mobile Documents/com~apple~CloudDocs/`. Use the native picker
  (⌘⇧G accepts the path) rather than typing a symlink.
- A missing or moved folder produces the **Notebook folder unavailable**
  prompt: choose **Re-link Folder…** for the new location or **Switch to
  Local Storage**. The workspace on screen is not cleared.
- A dataless / temporarily evicted iCloud file is classified as
  `icloud-unavailable` and reported as a **retryable** status. Polling keeps
  the last good snapshot; it never turns an unavailable listing into an
  empty notebook or a deletion. The file becomes usable again after iCloud
  downloads it (focus the window or press **Check Now** / **Retry**).

## Manual QA checklist (macOS)

### 0. Baseline local mode

- [ ] Launch a build with no Notebook configured. Create/edit/rename/delete
      sheets, reload: behaviour and `tapy.workspace.v3` are the same as
      `main`; no `.tapy` files are written.
- [ ] Web app (Playwright or browser): Settings → General → Notebook shows
      "Notebook folders are available in the macOS desktop app.", with no
      folder buttons and no sidebar Notebook indicator.

### 1. Create / open local folder + migration

- [ ] Settings → General → Notebook → **Choose Notebook Folder…**; pick an
      empty local folder (e.g. `~/Notebooks/Tapy Test`).
- [ ] The pending card shows the path with **Migrate Workspace Here** and
      **Create Empty Notebook**.
- [ ] With sheets in the workspace choose **Migrate Workspace Here**. The
      sidebar shows a quiet folder indicator and Settings shows **Notebook
      active**.
- [ ] Verify the folder contains `.tapy/notebook.json`,
      `.tapy/tombstones.json`, active `.tapy` notes, `.tapy/history/*.jsonl`
      for history and `.tapy/trash/` for trashed sheets; counts match the UI.
- [ ] **Local backup saved** is visible; **Restore Local Backup** restores the
      pre-migration workspace and **Clear Local Backup** removes the backup
      key only after an explicit click. Reload before clearing: backup still
      exists.
- [ ] A second launch auto-reopens the folder without asking again.
- [ ] Start with a folder that already has `.tapy/notebook.json`: **Open
      Notebook** loads it; no migration is offered.
- [ ] While active, create a folder and a tag, move a sheet into the folder,
      trash a sheet and restore it: verify `.tapy/notebook.json`,
      `.tapy/trash/` and the root `.tapy` files reflect it; relaunch and
      verify the folder/tag definitions and restored sheet are still there.

### 2. iCloud Drive folder

- [ ] Quit, then choose an empty folder under
      `~/Library/Mobile Documents/com~apple~CloudDocs/` (e.g. `Tapy Notebook`),
      migrate, edit a sheet, wait for sync.
- [ ] Confirm Finder shows the `.tapy` files in iCloud Drive (and a second
      signed-in Mac can see them after download).
- [ ] Choose a folder under `~/Documents` or `~/Desktop` the first time to
      confirm the macOS permission prompt; allow it and verify access. If
      denied, the error is shown and the local workspace is not switched.
- [ ] In Finder use **Remove Download** on a `.tapy` file (or otherwise
      make it dataless), then focus Tapy: Settings/notice must show a
      temporary unavailable/retry state — not a deleted sheet and not an
      empty notebook. Let iCloud download it again / **Check Now** and
      verify editing resumes.

### 3. Live edit + conflict visibility

- [ ] With the notebook active, edit a sheet in Tapy and wait ~1 s; the
      matching `.tapy` file changes on disk. Restart: edit persists.
- [ ] Simulate another device: change a sheet's `body`/`updatedAt` in the
      `.tapy` file outside Tapy (or on a second Mac), then edit the same
      sheet in Tapy **before** the next poll (~12 s) / without focusing
      another app first. A conflict copy appears under
      `.tapy/conflicts/<id>.<timestamp>.<device>.tapy`.
- [ ] The persistent banner on the affected sheet offers **View**, **Keep
      Mine**, **Use Copy**, **Archive**:
  - [ ] **View** opens a read-only preview of the conflict copy.
  - [ ] **Keep Mine** writes the current sheet version to the notebook and
        moves the copy to `.tapy/conflicts/archive/` (not deleted).
  - [ ] **Use Copy** replaces the sheet with the conflict copy and archives
        the copy.
  - [ ] **Archive** moves the copy aside without automatically deleting it
        and does not resolve by silently discarding local data.
- [ ] Verify no conflict copy is ever auto-removed by polling, focus or app
      restart.

### 4. Missing / moved folder & switching folders

- [ ] While a notebook is active, rename its folder in Finder, then focus
      Tapy: the notice says the folder is unavailable and offers **Re-link
      Folder…** / **Switch to Local Storage**. The sheets currently on screen
      remain intact.
- [ ] **Re-link Folder…** → pick the renamed folder → same notebook opens;
      edits continue. The new path is persisted (relaunch reopens it).
- [ ] **Switch to Local Storage** stops notebook writes, clears the active
      path, and leaves the local backup available to restore/clear.
- [ ] Switch between two different folders (A and B): local → choose A →
      migrate/open → edit; switch local → choose B → create/migrate → edit.
      A's files are not touched by B's edits; relaunch reopens the last
      active folder only.

### 5. Two windows / two devices

- [ ] Open the same notebook folder in two app windows/instances (or on a
      second Mac with iCloud Drive synced). Edit different sheets and wait:
      focusing the other window picks up the external change via the focus
      poll without restart.
- [ ] Edit the **same** sheet in both windows before a sync: one side saves,
      the other receives a conflict copy; the banner/actions above resolve
      it. The losing version is never silently lost.
- [ ] Close and relaunch both: the last successfully saved tree loads,
      tombstones/trash still apply, and unresolved conflict copies remain
      listed until explicitly handled.

### 6. Failure / rollback

- [ ] Choose a non-empty folder without a notebook: migration is refused and
      no existing file is overwritten.
- [ ] Force a migration failure (e.g. make the folder read-only before
      migrating; or revoke folder permission): the UI shows **Migration
      failed — nothing was switched**, offers **Download Backup**, keeps the
      local workspace untouched and the folder free of partial notebook
      files whenever the adapter can clean up. Retry after fixing works.
- [ ] Run `cargo check` inside `src-tauri/` and smoke-launch the app; the fs
      plugin must initialise before Settings/dialog use.

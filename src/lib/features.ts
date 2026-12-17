/**
 * Build-time feature switches for the 1.0 "local-only" release.
 *
 * Every account, cloud-sync, sharing or live-data path reads its state from
 * this single module instead of checking environment variables on its own.
 * Both switches default to off: a plain `npm run build` produces the offline
 * notepad calculator with local sheets only.
 */

/**
 * Accounts, cloud sync and sharing are not part of Tapy 1.0.
 * Enable with `NEXT_PUBLIC_ACCOUNTS=on` for the 1.1 build.
 */
export const accountsEnabled: boolean =
  process.env.NEXT_PUBLIC_ACCOUNTS === "on";

/**
 * Live data sources (exchange rates, tickers) are not part of Tapy 1.0.
 * Enable with `NEXT_PUBLIC_LIVE_DATA=on`.
 */
export const liveDataEnabled: boolean =
  process.env.NEXT_PUBLIC_LIVE_DATA === "on";

/**
 * Verbose updater diagnostics for local debugging only. Off by default so a
 * failed signature check stays invisible in the shipped build.
 * Enable with `NEXT_PUBLIC_UPDATE_DEBUG=on`.
 */
export const updateDebugLogging: boolean =
  process.env.NEXT_PUBLIC_UPDATE_DEBUG === "on";

/**
 * Desktop-Updates liegen in 1.0 still: das Release traegt keine Signatur und
 * kein `.tar.gz`-Artefakt, und der Update-Hook wird nicht eingebunden. Der
 * Status-Dialog liest diesen Wert, statt "Aus" fest in den Text zu schreiben.
 */
export const updatesEnabled: boolean = false;

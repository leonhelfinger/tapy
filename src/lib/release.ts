import releaseMetadata from "../../release.json";

export interface ReleaseMetadata {
  readonly version: string;
  readonly date: string;
}

/**
 * Single source of truth is `/release.json`. The version is mirrored into
 * `package.json` and `src-tauri/tauri.conf.json` because npm and the Tauri
 * bundler need a literal value; `scripts/check-release-metadata.mjs` fails the
 * build if those mirrors drift.
 */
export const RELEASE: ReleaseMetadata = {
  version: releaseMetadata.version,
  date: releaseMetadata.date,
};

/**
 * Formats the release date (YYYY-MM-DD) for display in the user's language.
 * UTC keeps the calendar day stable in every time zone.
 */
export function formatReleaseDate(isoDate: string, language: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/**
 * Stand der mitgelieferten Kurse.
 *
 * Der Export legt `/api/rates` als Datei in den Build (`out/api/rates`), dort
 * steht `lastUpdatedAt` aus dem Build. Der Dialog liest diese Datei lokal —
 * er fragt keine Kurs-Schnittstelle im Netz, sondern zeigt, wann die Kurse
 * zuletzt geholt wurden.
 */

export function parseRatesLastUpdatedAt(payload: unknown): number | null {
  if (typeof payload !== "object" || payload === null) return null;
  const value = (payload as { readonly lastUpdatedAt?: unknown })
    .lastUpdatedAt;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
}

/**
 * Tag des Builds in **lokaler** Zeit: ein Build um 00:30 Ortszeit soll den
 * 5. nennen, nicht den 4. (UTC) — dieselbe Falle wie beim Sicherungs-Dateinamen.
 * Die Formatierung ist die des Release-Termins, damit beide Zeilen gleich
 * aussehen.
 */
export function formatRatesDate(
  lastUpdatedAt: number,
  language: string
): string {
  return new Date(lastUpdatedAt).toLocaleDateString(language, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export async function loadRatesLastUpdatedAt(
  fetcher: typeof fetch = fetch
): Promise<number | null> {
  try {
    const response = await fetcher("/api/rates", { cache: "no-store" });
    if (!response.ok) return null;
    return parseRatesLastUpdatedAt(await response.json());
  } catch {
    return null;
  }
}

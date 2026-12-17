export interface GlobalVariableEntry {
  readonly id: string;
  readonly name: string;
  readonly value: string;
}

/**
 * Variablen, die Tapy 1.0 nie sichtbar angeboten hat ("tagessatz" lieferte
 * still 760 EUR, "rabatt" 10%). Sie fliegen aus den Defaults und beim Laden
 * auch aus dem persistierten Stand, sonst greifen die Defaults nie wieder.
 */
export const RETIRED_GLOBAL_VARIABLE_IDS: ReadonlySet<string> = new Set([
  "var-rabatt",
  "var-tagessatz",
]);

/**
 * Sichtbarer und editierbarer Default (Variables-Tab). Ein dokumentierter
 * Startwert, kein Geist: der Nutzer kann ihn ändern oder löschen.
 */
export const DEFAULT_GLOBAL_VARIABLES: ReadonlyArray<GlobalVariableEntry> = [
  { id: "var-mwst", name: "mwst", value: "19%" },
];

export function filterRetiredGlobalVariables(
  entries: ReadonlyArray<GlobalVariableEntry>
): ReadonlyArray<GlobalVariableEntry> {
  return entries.filter((entry) => !RETIRED_GLOBAL_VARIABLE_IDS.has(entry.id));
}

function isGlobalVariableEntry(value: unknown): value is GlobalVariableEntry {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<GlobalVariableEntry>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.value === "string"
  );
}

/**
 * Nimmt den persistierten Stand (unbekannte Form aus localStorage) und liefert
 * nur gültige, nicht ausgemusterte Variablen zurück. Kein Feld → Defaults.
 */
export function resolveGlobalVariables(
  storedValue: unknown
): ReadonlyArray<GlobalVariableEntry> {
  if (!Array.isArray(storedValue)) return DEFAULT_GLOBAL_VARIABLES;
  return filterRetiredGlobalVariables(storedValue.filter(isGlobalVariableEntry));
}

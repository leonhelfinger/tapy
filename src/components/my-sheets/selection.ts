/* Auswahl-Logik der „Meine Sheets"-Liste, ohne React — Linears Muster:
   Klick auf die Checkbox schaltet, Shift waehlt den Bereich vom Anker,
   Cmd/Strg schaltet einzeln. Alles andere bleibt eine Aktion auf der Zeile. */
export type Selection = ReadonlySet<string>;

export function toggleSelection(selected: Selection, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

export function selectRange(
  ids: ReadonlyArray<string>,
  anchorId: string | null,
  targetId: string
): Set<string> {
  const to = ids.indexOf(targetId);
  const from = anchorId === null ? to : ids.indexOf(anchorId);
  if (to < 0 || from < 0) return new Set([targetId]);
  const [start, end] = from <= to ? [from, to] : [to, from];
  return new Set(ids.slice(start, end + 1));
}

/* Nach einem Filterwechsel oder einem Bulk-Aktion darf die Auswahl keine
   Zeilen behalten, die gar nicht mehr sichtbar sind. */
export function pruneSelection(
  selected: Selection,
  visibleIds: ReadonlyArray<string>
): Set<string> {
  const visible = new Set(visibleIds);
  return new Set([...selected].filter((id) => visible.has(id)));
}

export type SelectionState = "none" | "some" | "all";

/* Zustand der Kopf-Checkbox: sie meint immer den aktiven Filter, nie die
   ganze Datenbank — sonst zeigte sie „halb“ fuer Zeilen, die unsichtbar sind. */
export function selectionState(
  selected: Selection,
  visibleIds: ReadonlyArray<string>
): SelectionState {
  const count = visibleIds.filter((id) => selected.has(id)).length;
  if (count === 0) return "none";
  return count === visibleIds.length ? "all" : "some";
}

/* Klick auf die Kopf-Checkbox: gesetzt waehlt ab, leer und halb waehlen alle
   Filterzeilen — Linears Verhalten, und der Grund, warum „halb“ kein dritter
   Klickzustand ist. */
export function toggleFilterSelection(
  selected: Selection,
  visibleIds: ReadonlyArray<string>
): Set<string> {
  const next = new Set(selected);
  if (selectionState(selected, visibleIds) === "all") {
    for (const id of visibleIds) next.delete(id);
  } else {
    for (const id of visibleIds) next.add(id);
  }
  return next;
}

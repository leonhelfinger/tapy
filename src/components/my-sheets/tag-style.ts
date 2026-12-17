import type { SheetDocument, SheetTag } from "@/types/sheets";

/* Die Palettenfarbe liegt als Token in `globals.css` und wird ueber
   `data-tag-color` gesetzt — kein Inline-Style, kein Roh-Hex im Baum. */

const NO_TAGS: ReadonlyArray<SheetTag> = [];

/* Ordnet die gespeicherten Ids den Tags zu; unbekannte Ids (z. B. gelöschte
   Tags) fallen still weg, statt die Zeile zu brechen. */
export function selectSheetTags(
  tags: ReadonlyArray<SheetTag>,
  sheet: SheetDocument
): ReadonlyArray<SheetTag> {
  if (!sheet.tagIds || sheet.tagIds.length === 0) return NO_TAGS;
  const byId = new Map(tags.map((tag) => [tag.id, tag]));
  return sheet.tagIds
    .map((tagId) => byId.get(tagId))
    .filter((tag): tag is SheetTag => tag !== undefined);
}

import { AppLocale } from "@/lib/i18n";
import { DEFAULT_FOLDER_ID, SheetDocument } from "@/types/sheets";

const MILLISECONDS_PER_MINUTE = 60 * 1000;
const MILLISECONDS_PER_HOUR = 60 * MILLISECONDS_PER_MINUTE;
const MILLISECONDS_PER_DAY = 24 * MILLISECONDS_PER_HOUR;

function capitalizeSingleWord(text: string): string {
  if (text.length === 0 || text.includes(" ")) return text;
  return `${text[0].toUpperCase()}${text.slice(1)}`;
}

/**
 * Formatiert einen Zeitstempel dynamisch mit Intl.RelativeTimeFormat basierend auf der aktiven Sprache.
 */
export function formatRelativeTimestamp(
  timestampMs: number,
  locale: AppLocale = "de",
  referenceNowMs: number = Date.now()
): string {
  const elapsedMs = Math.max(0, referenceNowMs - timestampMs);
  const shortFormatter = new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
    style: "short",
  });
  const compactFormatter = new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
    style: locale === "en" ? "narrow" : "short",
  });

  if (elapsedMs < MILLISECONDS_PER_MINUTE) {
    return capitalizeSingleWord(shortFormatter.format(0, "second"));
  }
  if (elapsedMs < MILLISECONDS_PER_HOUR) {
    const minutes = Math.floor(elapsedMs / MILLISECONDS_PER_MINUTE);
    return compactFormatter.format(-minutes, "minute");
  }
  if (elapsedMs < MILLISECONDS_PER_DAY) {
    const hours = Math.floor(elapsedMs / MILLISECONDS_PER_HOUR);
    return compactFormatter.format(-hours, "hour");
  }
  const days = Math.floor(elapsedMs / MILLISECONDS_PER_DAY);
  if (days < 7) {
    return capitalizeSingleWord(shortFormatter.format(-days, "day"));
  }
  return new Intl.DateTimeFormat(locale).format(new Date(timestampMs));
}

/**
 * Prüft, ob eine Textzeile eine reine Überschrift oder Kommentarzeile ist.
 */
function isCommentOrHeadingLine(trimmedLine: string): boolean {
  return trimmedLine.startsWith("#") || trimmedLine.startsWith("//");
}

/**
 * Extrahiert die ersten zwei Rechenzeilen eines Sheets für die Kachel-Vorschau.
 */
export function extractSheetPreviewLines(content: string): string[] {
  const nonEmptyLines = content
    .split("\n")
    .map((lineText) => lineText.trim())
    .filter((lineText) => lineText.length > 0);

  const calculationLines = nonEmptyLines.filter(
    (lineText) => !isCommentOrHeadingLine(lineText)
  );
  const candidateLines =
    calculationLines.length > 0 ? calculationLines : nonEmptyLines;
  return candidateLines.slice(0, 2);
}

/**
 * Filtert gespeicherte Sheets anhand eines Suchbegriffs über Titel und Inhalt.
 */
export function filterSheetsByQuery(
  sheets: ReadonlyArray<SheetDocument>,
  searchQuery: string
): SheetDocument[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  if (normalizedQuery.length === 0) {
    return [...sheets];
  }
  return sheets.filter(
    (sheet) =>
      sheet.title.toLowerCase().includes(normalizedQuery) ||
      sheet.content.toLowerCase().includes(normalizedQuery)
  );
}

/**
 * Erzeugt eine Sheet-ID. Beim Sync werden Nicht-UUIDs deterministisch gehasht,
 * dadurch bekämen alle Nutzer dieselbe ID und der erste Upload kollidiert auf
 * `sheets_pkey`. Deshalb ist die ID hier eine echte UUID.
 */
export function createSheetId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  // Fallback für unsichere Kontexte ohne crypto.randomUUID: v4-UUID aus Zufallsbytes.
  const randomValues = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(randomValues);
  } else {
    for (let index = 0; index < randomValues.length; index++) {
      randomValues[index] = Math.floor(Math.random() * 256);
    }
  }
  randomValues[6] = (randomValues[6] & 0x0f) | 0x40;
  randomValues[8] = (randomValues[8] & 0x3f) | 0x80;
  const hex = Array.from(randomValues, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Erzeugt ein neues leeres Sheet-Dokument mit eindeutiger ID.
 */
export function createBlankSheetDocument(
  sheetNumber: number,
  folderId: string = DEFAULT_FOLDER_ID
): SheetDocument {
  const title = `Sheet ${sheetNumber}`;
  return {
    id: createSheetId(),
    title,
    content: `# ${title}\n\n`,
    updatedAt: Date.now(),
    folderId,
    deletedAt: null,
  };
}

/**
 * Erststart: genau ein leeres Sheet. Keine Beispiel-Sheets mit erfundenen
 * Finanzen, keine festen IDs — leer ist ehrlicher als Demo-Daten.
 */
export function createInitialSheets(): ReadonlyArray<SheetDocument> {
  return [
    {
      id: createSheetId(),
      title: "Sheet 1",
      content: "",
      updatedAt: Date.now(),
      folderId: DEFAULT_FOLDER_ID,
      deletedAt: null,
    },
  ];
}


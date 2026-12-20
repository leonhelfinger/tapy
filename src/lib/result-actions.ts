export interface ResultActionPayload {
  readonly formattedResult: string;
  readonly numericalValue: number;
  readonly currencyCode?: string;
}

export type ResultActionHandler = (
  lineIndex: number,
  result: ResultActionPayload | null
) => void;

/**
 * Maschinenlesbarer Wert für die Zwischenablage: kein Tausender-Trenner, ein
 * Punkt als Dezimaltrenner. Die sichtbare Formatierung bleibt davon unberührt.
 */
export function formatResultForClipboard(payload: ResultActionPayload): string {
  const value = Object.is(payload.numericalValue, -0)
    ? 0
    : payload.numericalValue;
  const numberText = String(value);
  return payload.currencyCode
    ? `${numberText} ${payload.currencyCode}`
    : numberText;
}

export function insertLineReference(
  content: string,
  selectionStart: number,
  selectionEnd: number,
  lineIndex: number
): { readonly nextContent: string; readonly cursor: number } {
  const reference = `line ${lineIndex}`;
  const start = Math.max(0, Math.min(selectionStart, content.length));
  const end = Math.max(start, Math.min(selectionEnd, content.length));
  // A reference is a token pair ("line" + number). If it is inserted flush
  // against an identifier character it would merge into one token (for
  // example "line 210" instead of a reference followed by "10"). Keep one
  // separating space on either side where needed.
  const isIdentifierCharacter = (character: string | undefined): boolean =>
    character !== undefined && /[A-Za-z0-9_äöüÄÖÜß]/.test(character);
  const leadingSpace = isIdentifierCharacter(content[start - 1]) ? " " : "";
  const trailingSpace = isIdentifierCharacter(content[end]) ? " " : "";
  const insertion = `${leadingSpace}${reference}${trailingSpace}`;
  return {
    nextContent: `${content.slice(0, start)}${insertion}${content.slice(end)}`,
    cursor: start + insertion.length,
  };
}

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
  return {
    nextContent: `${content.slice(0, start)}${reference}${content.slice(end)}`,
    cursor: start + reference.length,
  };
}

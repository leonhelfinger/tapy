/**
 * Unterstützte Tokentypen für den mathematischen Lexer von Tapy.
 */
export type TokenType =
  | "Number"
  | "Percentage"
  | "Operator"
  | "ParenthesisOpen"
  | "ParenthesisClose"
  | "Assignment"
  | "Identifier"
  | "LineReference"
  | "KeywordOf"
  | "KeywordIn"
  | "Currency"
  | "Word";

/**
 * Repräsentiert ein einzelnes extrahiertes Token aus einer Notizzeile.
 */
export interface Token {
  readonly tokenType: TokenType;
  readonly tokenValue: string;
  readonly numericalValue?: number;
  readonly currencyCode?: string;
  readonly startCharacterPosition: number;
  readonly endCharacterPosition: number;
}

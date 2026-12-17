import fs from "node:fs";
import path from "node:path";

/**
 * Die Kette wird aus dem Verzeichnis gelesen, nicht gepflegt. Eine neue
 * Migration wird damit automatisch mitgeprüft; eine feste Liste hatte den
 * Fehler, dass eine zusätzliche Datei still ungeprüft blieb.
 */
function readMigrationDirectory(): string[] {
  const directory = path.join(process.cwd(), "supabase/migrations");
  return fs
    .readdirSync(directory)
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort((left, right) => left.localeCompare(right));
}

export const MIGRATION_FILES: ReadonlyArray<string> = readMigrationDirectory();

export interface MigrationSource {
  readonly fileName: string;
  readonly sql: string;
}

export function readMigrationSources(): ReadonlyArray<MigrationSource> {
  const directory = path.join(process.cwd(), "supabase/migrations");
  return MIGRATION_FILES.map((fileName) => ({
    fileName,
    sql: fs.readFileSync(path.join(directory, fileName), "utf8"),
  }));
}

function stripLineComments(sql: string): string {
  return sql.replace(/^\s*--.*$/gm, "");
}

/**
 * Splits a migration into single SQL statements without touching semicolons
 * inside dollar-quoted function bodies.
 */
export function splitSqlStatements(sql: string): ReadonlyArray<string> {
  const source = stripLineComments(sql);
  const statements: string[] = [];
  let current = "";
  let dollarTag: string | null = null;

  for (let index = 0; index < source.length; index += 1) {
    const remainder = source.slice(index);

    if (dollarTag) {
      if (remainder.startsWith(dollarTag)) {
        current += dollarTag;
        index += dollarTag.length - 1;
        dollarTag = null;
        continue;
      }
      current += source[index];
      continue;
    }

    const opening = /^\$[A-Za-z_]*\$/.exec(remainder);
    if (opening) {
      dollarTag = opening[0];
      current += opening[0];
      index += opening[0].length - 1;
      continue;
    }

    if (source[index] === ";") {
      if (current.trim()) statements.push(current.trim());
      current = "";
      continue;
    }

    current += source[index];
  }

  if (current.trim()) statements.push(current.trim());
  return statements;
}

export function readMigrationStatements(): ReadonlyArray<string> {
  return readMigrationSources().flatMap((source) =>
    splitSqlStatements(source.sql)
  );
}

export function findStatements(
  statements: ReadonlyArray<string>,
  pattern: RegExp
): ReadonlyArray<string> {
  return statements.filter((statement) => pattern.test(statement));
}

export function findLastStatement(
  statements: ReadonlyArray<string>,
  pattern: RegExp
): string | undefined {
  return [...statements].reverse().find((statement) => pattern.test(statement));
}

/**
 * Notebook ZIP export/import. The archive mirrors the exact `.tapy/` folder
 * layout used by macOS and Chromium (root `.tapy` notes + `.tapy/` metadata).
 */
import { strToU8, unzipSync, zipSync } from "fflate";
import {
  MemoryNotebookAdapter,
  NotebookRepository,
  type NotebookAdapter,
  type LoadedNotebook,
} from "@/lib/notebook/notebook-adapter";
import {
  parseNotebookManifest,
  readSheetHistory,
  type NotebookTombstoneFile,
} from "@/lib/notebook/notebook-manifest";
import {
  isValidNotebookSheetId,
  parseTapyFile,
} from "@/lib/notebook/tapy-format";

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

export const MAX_NOTEBOOK_ZIP_BYTES = 32 * 1024 * 1024;
export const MAX_NOTEBOOK_ZIP_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;
export const MAX_NOTEBOOK_ZIP_ENTRY_BYTES = 16 * 1024 * 1024;
export const MAX_NOTEBOOK_ZIP_ENTRIES = 5000;

const ALLOWED_DIRECTORIES = new Set([
  ".tapy/",
  ".tapy/history/",
  ".tapy/conflicts/",
  ".tapy/conflicts/archive/",
  ".tapy/trash/",
]);

export class NotebookZipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotebookZipError";
  }
}

export interface NotebookZipSummary {
  readonly fileCount: number;
  readonly noteCount: number;
  readonly trashedCount: number;
  readonly conflictCount: number;
  readonly historyFileCount: number;
  readonly tombstoneCount: number;
}

export type NotebookZipImportResult =
  | {
      readonly ok: true;
      readonly files: Readonly<Record<string, string>>;
      readonly notebook: LoadedNotebook;
      readonly summary: NotebookZipSummary;
    }
  | { readonly ok: false; readonly error: string };

export type NotebookZipExportResult =
  | {
      readonly ok: true;
      readonly bytes: Uint8Array;
      readonly fileCount: number;
    }
  | { readonly ok: false; readonly error: string };

/** Exact allow-list for archive paths; shared by export and import. */
export function isAllowedNotebookZipPath(path: string): boolean {
  if (path === ".tapy/notebook.json" || path === ".tapy/tombstones.json") {
    return true;
  }
  if (!path.includes("/")) {
    return path.endsWith(".tapy") && path.length > ".tapy".length;
  }
  if (path.startsWith(".tapy/history/")) {
    const rest = path.slice(".tapy/history/".length);
    if (rest.includes("/") || !rest.endsWith(".jsonl")) return false;
    return isValidNotebookSheetId(rest.slice(0, -".jsonl".length));
  }
  if (path.startsWith(".tapy/conflicts/archive/")) {
    const rest = path.slice(".tapy/conflicts/archive/".length);
    return !rest.includes("/") && rest.endsWith(".tapy") && rest.length > 5;
  }
  if (path.startsWith(".tapy/conflicts/")) {
    const rest = path.slice(".tapy/conflicts/".length);
    return !rest.includes("/") && rest.endsWith(".tapy") && rest.length > 5;
  }
  if (path.startsWith(".tapy/trash/")) {
    const rest = path.slice(".tapy/trash/".length);
    return !rest.includes("/") && rest.endsWith(".tapy") && rest.length > 5;
  }
  return false;
}

function isSkippableZipPath(path: string): boolean {
  return (
    path.startsWith("__MACOSX/") ||
    path === "__MACOSX" ||
    path === ".DS_Store" ||
    path.endsWith("/.DS_Store")
  );
}

function assertSafeZipPath(rawName: string): string {
  if (rawName.length === 0 || rawName.length > 1024) {
    throw new NotebookZipError("archive contains an empty or overlong path");
  }
  if (/[\u0000-\u001f\u007f]/.test(rawName)) {
    throw new NotebookZipError(
      "archive contains a path with control characters"
    );
  }
  if (rawName.includes("\\")) {
    throw new NotebookZipError(
      `archive path uses backslashes (not a notebook path): ${rawName}`
    );
  }
  let name = rawName;
  while (name.startsWith("./")) name = name.slice(2);
  if (name.startsWith("/") || /^[A-Za-z]:/.test(name)) {
    throw new NotebookZipError(`archive contains an absolute path: ${rawName}`);
  }
  const parts = name.split("/");
  if (
    parts.some((part) => part === ".." || part === "." || part.length === 0)
  ) {
    throw new NotebookZipError(`archive contains an unsafe path: ${rawName}`);
  }
  for (const part of parts) {
    if (part.length > 255) {
      throw new NotebookZipError(
        `archive contains an overlong path segment: ${part}`
      );
    }
  }
  name = parts.join("/");
  return name.endsWith("/") ? name : name;
}

interface RawCentralEntry {
  readonly name: string;
  readonly compression: number;
  readonly compressedSize: number;
  readonly originalSize: number;
  readonly localHeaderOffset: number;
}

function u16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function u32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function findEndOfCentralDirectory(view: DataView): number {
  const length = view.byteLength;
  const min = Math.max(0, length - 22 - 0xffff);
  for (let offset = length - 22; offset >= min; offset--) {
    if (u32(view, offset) !== EOCD_SIGNATURE) continue;
    const commentLength = u16(view, offset + 20);
    if (offset + 22 + commentLength === length) return offset;
  }
  return -1;
}

function readRawCentralDirectory(bytes: Uint8Array): RawCentralEntry[] {
  if (bytes.byteLength < 22) {
    throw new NotebookZipError("the file is too small to be a ZIP archive");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocdOffset = findEndOfCentralDirectory(view);
  if (eocdOffset < 0) {
    throw new NotebookZipError(
      "the ZIP end-of-central-directory record is missing"
    );
  }
  if (u16(view, eocdOffset + 4) !== 0 || u16(view, eocdOffset + 6) !== 0) {
    throw new NotebookZipError("multi-disk ZIP archives are not supported");
  }
  const diskEntries = u16(view, eocdOffset + 8);
  const totalEntries = u16(view, eocdOffset + 10);
  const centralSize = u32(view, eocdOffset + 12);
  const centralOffset = u32(view, eocdOffset + 16);
  if (diskEntries !== totalEntries) {
    throw new NotebookZipError("the ZIP central directory is inconsistent");
  }
  if (
    diskEntries === 0xffff ||
    centralSize === 0xffffffff ||
    centralOffset === 0xffffffff
  ) {
    throw new NotebookZipError("ZIP64 archives are not supported");
  }
  if (totalEntries === 0) throw new NotebookZipError("the archive is empty");
  if (totalEntries > MAX_NOTEBOOK_ZIP_ENTRIES) {
    throw new NotebookZipError(
      `the archive has too many entries (${totalEntries}; limit ${MAX_NOTEBOOK_ZIP_ENTRIES})`
    );
  }
  if (centralOffset + centralSize > eocdOffset) {
    throw new NotebookZipError("the ZIP central directory is out of bounds");
  }

  const entries: RawCentralEntry[] = [];
  let offset = centralOffset;
  const end = centralOffset + centralSize;
  let totalUncompressed = 0;

  for (let index = 0; index < totalEntries; index++) {
    if (offset + 46 > end || u32(view, offset) !== CENTRAL_SIGNATURE) {
      throw new NotebookZipError(
        `the ZIP central directory is corrupt (entry ${index + 1})`
      );
    }
    const flags = u16(view, offset + 8);
    const compression = u16(view, offset + 10);
    const compressedSize = u32(view, offset + 20);
    const originalSize = u32(view, offset + 24);
    const nameLength = u16(view, offset + 28);
    const extraLength = u16(view, offset + 30);
    const commentLength = u16(view, offset + 32);
    const localHeaderOffset = u32(view, offset + 42);
    if (offset + 46 + nameLength + extraLength + commentLength > end) {
      throw new NotebookZipError("a ZIP central-directory entry is truncated");
    }
    if ((flags & 0x1) !== 0 || (flags & 0x40) !== 0) {
      throw new NotebookZipError("encrypted ZIP entries are not supported");
    }
    if (compression !== 0 && compression !== 8) {
      throw new NotebookZipError(
        `unsupported ZIP compression method ${compression} (only store/deflate are supported)`
      );
    }
    if (
      compressedSize === 0xffffffff ||
      originalSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      throw new NotebookZipError("ZIP64 archives are not supported");
    }
    let name: string;
    try {
      name = new TextDecoder("utf-8", { fatal: true }).decode(
        bytes.subarray(offset + 46, offset + 46 + nameLength)
      );
    } catch {
      throw new NotebookZipError("a ZIP entry name is not valid UTF-8");
    }
    assertSafeZipPath(name);
    if (localHeaderOffset + 30 > bytes.byteLength) {
      throw new NotebookZipError("a ZIP local header is out of bounds");
    }
    if (u32(view, localHeaderOffset) !== LOCAL_SIGNATURE) {
      throw new NotebookZipError(
        "a ZIP local file header is missing or corrupt"
      );
    }
    const localNameLength = u16(view, localHeaderOffset + 26);
    if (localNameLength !== nameLength) {
      throw new NotebookZipError(
        "a ZIP entry's local and central filenames differ"
      );
    }
    const localName = bytes.subarray(
      localHeaderOffset + 30,
      localHeaderOffset + 30 + localNameLength
    );
    const centralName = bytes.subarray(offset + 46, offset + 46 + nameLength);
    if (
      localName.length !== centralName.length ||
      localName.some((byte, byteIndex) => byte !== centralName[byteIndex])
    ) {
      throw new NotebookZipError(
        "a ZIP entry's local and central filenames differ"
      );
    }
    if (originalSize > MAX_NOTEBOOK_ZIP_ENTRY_BYTES) {
      throw new NotebookZipError(
        `a ZIP entry is too large to import (${originalSize} bytes)`
      );
    }
    totalUncompressed += originalSize;
    if (totalUncompressed > MAX_NOTEBOOK_ZIP_UNCOMPRESSED_BYTES) {
      throw new NotebookZipError(
        "the ZIP expands to more than the Notebook import limit"
      );
    }
    entries.push({
      name,
      compression,
      compressedSize,
      originalSize,
      localHeaderOffset,
    });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (offset !== end) {
    throw new NotebookZipError("the ZIP central directory has trailing data");
  }
  return entries;
}

async function validateNotebookFiles(
  files: Readonly<Record<string, string>>
): Promise<{
  notebook: LoadedNotebook;
  summary: NotebookZipSummary;
}> {
  const manifestRaw = files[".tapy/notebook.json"];
  if (manifestRaw === undefined) {
    throw new NotebookZipError(
      "missing .tapy/notebook.json at the archive root"
    );
  }
  const manifest = parseNotebookManifest(manifestRaw);
  if (!manifest.ok) {
    throw new NotebookZipError(
      `invalid notebook.json: ${manifest.error.message}`
    );
  }
  for (const path of Object.keys(files)) {
    if (!path.endsWith(".tapy")) continue;
    const parsed = parseTapyFile(files[path]);
    if (!parsed.ok) {
      throw new NotebookZipError(
        `invalid .tapy file ${path}: ${parsed.error.message}`
      );
    }
  }
  const adapter = new MemoryNotebookAdapter({
    initialFiles: { ...files },
  });
  const repository = new NotebookRepository(adapter, {
    deviceId: "zip-import",
  });
  const loaded = await repository.loadNotebook();
  if (!loaded.ok) {
    throw new NotebookZipError(
      `the notebook tree is invalid: ${loaded.error.message}`
    );
  }
  if (loaded.notebook.issues.length > 0) {
    throw new NotebookZipError(
      `the notebook tree has unreadable files: ${loaded.notebook.issues
        .map((issue) => issue.path)
        .join(", ")}`
    );
  }
  const noteIds = [
    ...loaded.notebook.notes.map((note) => note.id),
    ...loaded.notebook.trashedNotes.map((note) => note.id),
  ];
  if (new Set(noteIds).size !== noteIds.length) {
    throw new NotebookZipError("duplicate sheet ids were found in the archive");
  }
  for (const id of noteIds) {
    const historyPath = `.tapy/history/${id}.jsonl`;
    if (files[historyPath] !== undefined) {
      const read = await readSheetHistory(adapter, id);
      if (read.skippedLines > 0) {
        throw new NotebookZipError(
          `history for ${id} contains ${read.skippedLines} corrupt line(s)`
        );
      }
    }
  }
  // Tombstones are already parsed by loadNotebook; explicit parse keeps the
  // failure message focused if only this file is malformed.
  if (files[".tapy/tombstones.json"] !== undefined) {
    try {
      const parsed = JSON.parse(files[".tapy/tombstones.json"]) as unknown;
      if (
        !parsed ||
        typeof parsed !== "object" ||
        (parsed as NotebookTombstoneFile).kind !== "tapy-tombstones" ||
        (parsed as NotebookTombstoneFile).version !== 1 ||
        typeof (parsed as NotebookTombstoneFile).tombstones !== "object"
      ) {
        throw new Error("unexpected tombstone file shape");
      }
    } catch (error) {
      throw new NotebookZipError(
        `invalid .tapy/tombstones.json: ${
          error instanceof Error ? error.message : "invalid JSON"
        }`
      );
    }
  }
  const summary: NotebookZipSummary = {
    fileCount: Object.keys(files).length,
    noteCount: loaded.notebook.notes.length,
    trashedCount: loaded.notebook.trashedNotes.length,
    conflictCount: loaded.notebook.conflicts.length,
    historyFileCount: Object.keys(files).filter((path) =>
      path.startsWith(".tapy/history/")
    ).length,
    tombstoneCount: loaded.notebook.tombstones.length,
  };
  return { notebook: loaded.notebook, summary };
}

/**
 * Strictly parses and validates an imported Notebook ZIP. Nothing is written
 * anywhere here: callers only replace browser data after this returns ok.
 */
export async function parseNotebookZip(
  bytes: Uint8Array
): Promise<NotebookZipImportResult> {
  try {
    if (bytes.byteLength > MAX_NOTEBOOK_ZIP_BYTES) {
      throw new NotebookZipError(
        `the ZIP is too large (${bytes.byteLength} bytes; limit ${MAX_NOTEBOOK_ZIP_BYTES})`
      );
    }
    const entries = readRawCentralDirectory(bytes);
    const allowedNames = new Set<string>();
    const seenNames = new Set<string>();
    for (const entry of entries) {
      const name = entry.name;
      if (name.endsWith("/")) {
        if (isSkippableZipPath(name.slice(0, -1)) || isSkippableZipPath(name))
          continue;
        if (!ALLOWED_DIRECTORIES.has(name)) {
          throw new NotebookZipError(`unexpected archive directory: ${name}`);
        }
        continue;
      }
      if (isSkippableZipPath(name)) continue;
      if (!isAllowedNotebookZipPath(name)) {
        throw new NotebookZipError(`unexpected archive entry: ${name}`);
      }
      const folded = name.toLowerCase();
      if (seenNames.has(folded)) {
        throw new NotebookZipError(`duplicate archive entry: ${name}`);
      }
      seenNames.add(folded);
      allowedNames.add(name);
    }
    if (allowedNames.size === 0) {
      throw new NotebookZipError(
        "the archive does not contain any Notebook files"
      );
    }

    let extracted: Record<string, Uint8Array>;
    try {
      extracted = unzipSync(bytes, {
        filter: (file) => allowedNames.has(file.name),
      });
    } catch (error) {
      throw new NotebookZipError(
        `the ZIP data is corrupt or uses an unsupported feature: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
    if (
      extracted === null ||
      typeof extracted !== "object" ||
      Object.keys(extracted).length !== allowedNames.size
    ) {
      throw new NotebookZipError("the ZIP data is incomplete or corrupt");
    }
    const files: Record<string, string> = {};
    const decoder = new TextDecoder("utf-8", { fatal: true });
    for (const name of allowedNames) {
      const data = extracted[name];
      if (!(data instanceof Uint8Array)) {
        throw new NotebookZipError(`missing ZIP entry data for ${name}`);
      }
      try {
        files[name] = decoder.decode(data);
      } catch {
        throw new NotebookZipError(
          `archive entry ${name} is not valid UTF-8 text`
        );
      }
    }
    const { notebook, summary } = await validateNotebookFiles(files);
    return { ok: true, files, notebook, summary };
  } catch (error) {
    const message =
      error instanceof NotebookZipError
        ? error.message
        : error instanceof Error
          ? error.message
          : String(error);
    return { ok: false, error: message };
  }
}

/** Collects only the exact Notebook layout from any adapter for export. */
export async function collectNotebookTreeFiles(
  adapter: NotebookAdapter
): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  const visit = async (directory: string): Promise<void> => {
    const entries = await adapter.listDir(directory);
    for (const entry of entries) {
      if (entry.kind === "directory") {
        if (directory === "" && entry.name !== ".tapy") continue;
        if (entry.path === ".tapy" || entry.path.startsWith(".tapy/")) {
          await visit(entry.path);
        }
        continue;
      }
      if (!isAllowedNotebookZipPath(entry.path)) continue;
      files[entry.path] = await adapter.readFile(entry.path);
    }
  };
  await visit("");
  const sorted: Record<string, string> = {};
  for (const path of Object.keys(files).sort()) sorted[path] = files[path];
  return sorted;
}

export async function exportNotebookZip(
  adapter: NotebookAdapter
): Promise<NotebookZipExportResult> {
  try {
    const files = await collectNotebookTreeFiles(adapter);
    if (files[".tapy/notebook.json"] === undefined) {
      return {
        ok: false,
        error: "There is no notebook.json to export in this notebook folder.",
      };
    }
    const zippable: Record<string, Uint8Array> = {};
    for (const [path, content] of Object.entries(files)) {
      zippable[path] = strToU8(content);
    }
    const bytes = zipSync(zippable, { level: 6 });
    return { ok: true, bytes, fileCount: Object.keys(files).length };
  } catch (error) {
    return {
      ok: false,
      error: `Could not export the Notebook: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }
}

/** Simple safe archive filename; keeps the user's folder name. */
export function buildNotebookZipFileName(folderName: string | null): string {
  const cleaned = (folderName ?? "Tapy Notebook")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${cleaned || "Tapy Notebook"}.zip`;
}

/** Browser-only download helper for exported zip bytes. */
export function downloadNotebookZip(bytes: Uint8Array, fileName: string): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([bytes as unknown as BlobPart], {
    type: "application/zip",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

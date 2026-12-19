/**
 * Low-level IndexedDB persistence shared by the browser fallback notebook
 * (files store) and the Chromium FSA adapter (directory handle store).
 * The notebook tree is stored 1:1 by POSIX path; data never shares the 5 MB
 * localStorage workspace key.
 */

export const NOTEBOOK_BROWSER_DB_NAME = "tapy-notebook-web-v1";
const NOTEBOOK_BROWSER_DB_VERSION = 1;
const FILES_STORE = "files";
const HANDLES_STORE = "handles";
const FSA_HANDLE_KEY = "active-fsa-directory";

export interface BrowserFileRecord {
  readonly path: string;
  readonly content: string;
  readonly mtimeMs: number;
}

function indexedDbFactory(): IDBFactory | null {
  if (typeof indexedDB === "undefined") return null;
  return indexedDB;
}

export function isBrowserStorageAvailable(): boolean {
  return indexedDbFactory() !== null;
}

function openBrowserDb(): Promise<IDBDatabase> {
  const factory = indexedDbFactory();
  if (!factory) {
    return Promise.reject(
      new Error("IndexedDB is not available in this browser")
    );
  }
  return new Promise((resolve, reject) => {
    const request = factory.open(
      NOTEBOOK_BROWSER_DB_NAME,
      NOTEBOOK_BROWSER_DB_VERSION
    );
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(FILES_STORE)) {
        db.createObjectStore(FILES_STORE, { keyPath: "path" });
      }
      if (!db.objectStoreNames.contains(HANDLES_STORE)) {
        db.createObjectStore(HANDLES_STORE);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () =>
      reject(
        request.error ?? new Error("Could not open Notebook browser storage")
      );
    request.onblocked = () =>
      reject(
        new Error(
          "Notebook browser storage is blocked by another Tapy tab. Close other tabs and retry."
        )
      );
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ?? new Error("Notebook browser storage request failed")
      );
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(
        tx.error ?? new Error("Notebook browser storage transaction failed")
      );
    tx.onabort = () =>
      reject(
        tx.error ?? new Error("Notebook browser storage transaction aborted")
      );
  });
}

export async function getAllBrowserFileRecords(): Promise<BrowserFileRecord[]> {
  const db = await openBrowserDb();
  try {
    const tx = db.transaction(FILES_STORE, "readonly");
    const records = await requestResult(
      tx.objectStore(FILES_STORE).getAll() as IDBRequest<BrowserFileRecord[]>
    );
    await transactionDone(tx);
    return records;
  } finally {
    db.close();
  }
}

export async function getBrowserFileRecord(
  path: string
): Promise<BrowserFileRecord | undefined> {
  const db = await openBrowserDb();
  try {
    const tx = db.transaction(FILES_STORE, "readonly");
    const record = await requestResult(
      tx.objectStore(FILES_STORE).get(path) as IDBRequest<
        BrowserFileRecord | undefined
      >
    );
    await transactionDone(tx);
    return record;
  } finally {
    db.close();
  }
}

export async function putBrowserFileRecord(
  record: BrowserFileRecord
): Promise<void> {
  const db = await openBrowserDb();
  try {
    const tx = db.transaction(FILES_STORE, "readwrite");
    tx.objectStore(FILES_STORE).put(record);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function putBrowserFileExclusive(
  record: BrowserFileRecord
): Promise<boolean> {
  const db = await openBrowserDb();
  try {
    const tx = db.transaction(FILES_STORE, "readwrite");
    const store = tx.objectStore(FILES_STORE);
    const existing = await requestResult(
      store.get(record.path) as IDBRequest<BrowserFileRecord | undefined>
    );
    if (existing !== undefined) {
      await transactionDone(tx);
      return false;
    }
    store.put(record);
    await transactionDone(tx);
    return true;
  } finally {
    db.close();
  }
}

export async function deleteBrowserFileRecord(path: string): Promise<void> {
  const db = await openBrowserDb();
  try {
    const tx = db.transaction(FILES_STORE, "readwrite");
    tx.objectStore(FILES_STORE).delete(path);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

/** Replaces the whole browser-stored tree in one atomic IndexedDB transaction. */
export async function replaceBrowserFileRecords(
  files: Readonly<Record<string, string>>,
  now: () => number = () => Date.now()
): Promise<void> {
  const db = await openBrowserDb();
  try {
    const tx = db.transaction(FILES_STORE, "readwrite");
    const store = tx.objectStore(FILES_STORE);
    store.clear();
    const mtimeMs = now();
    for (const [path, content] of Object.entries(files)) {
      store.put({ path, content, mtimeMs } satisfies BrowserFileRecord);
    }
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function hasBrowserNotebookFiles(): Promise<boolean> {
  if (!isBrowserStorageAvailable()) return false;
  try {
    return (await getBrowserFileRecord(".tapy/notebook.json")) !== undefined;
  } catch {
    return false;
  }
}

export async function saveFsaDirectoryHandle(handle: unknown): Promise<void> {
  const db = await openBrowserDb();
  try {
    const tx = db.transaction(HANDLES_STORE, "readwrite");
    tx.objectStore(HANDLES_STORE).put(handle, FSA_HANDLE_KEY);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function loadFsaDirectoryHandle(): Promise<unknown | null> {
  if (!isBrowserStorageAvailable()) return null;
  try {
    const db = await openBrowserDb();
    try {
      const tx = db.transaction(HANDLES_STORE, "readonly");
      const handle = await requestResult(
        tx.objectStore(HANDLES_STORE).get(FSA_HANDLE_KEY)
      );
      await transactionDone(tx);
      return handle ?? null;
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function clearFsaDirectoryHandle(): Promise<void> {
  const db = await openBrowserDb();
  try {
    const tx = db.transaction(HANDLES_STORE, "readwrite");
    tx.objectStore(HANDLES_STORE).delete(FSA_HANDLE_KEY);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

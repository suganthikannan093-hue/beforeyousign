import type { WalletDoc } from "./types";

const DB_NAME = "beforeyousign";
const STORE = "documents";
const VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("savedAt", "savedAt");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB failed."));
  });
}

export async function saveWalletDoc(doc: WalletDoc): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(doc);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not save the document."));
  });
  db.close();
}

export async function listWalletDocs(): Promise<WalletDoc[]> {
  const db = await openDb();
  const rows = await new Promise<WalletDoc[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => {
      const list = (req.result as WalletDoc[]) ?? [];
      list.sort((a, b) => b.savedAt - a.savedAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error ?? new Error("Could not read the wallet."));
  });
  db.close();
  return rows;
}

export async function getWalletDoc(id: string): Promise<WalletDoc | null> {
  const db = await openDb();
  const row = await new Promise<WalletDoc | null>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve((req.result as WalletDoc) ?? null);
    req.onerror = () => reject(req.error ?? new Error("Could not open the document."));
  });
  db.close();
  return row;
}

export async function deleteWalletDoc(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Could not delete the document."));
  });
  db.close();
}

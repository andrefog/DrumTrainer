import { translate } from "../i18n/runtime";
import { migrateLegacyIndexedDb } from "../prefs/legacyProductStorage";
import { chartsFromJson, chartsToJson, type LocalChart } from "./library";

const DB_NAME = "drumtrainer-charts";
const STORE = "versions";
const KEY = "all";

type Row = { id: string; json: string };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => {
      const db = request.result;
      migrateLegacyIndexedDb(db).then(() => resolve(db), reject);
    };
    request.onerror = () => reject(request.error ?? new Error(translate("indexeddb")));
  });
}

export async function readLocalCharts(): Promise<LocalChart[]> {
  const db = await openDb();
  try {
    const row = await request<Row | undefined>(db.transaction(STORE, "readonly").objectStore(STORE).get(KEY));
    return chartsFromJson(row?.json ?? null);
  } finally {
    db.close();
  }
}

export async function writeLocalCharts(charts: readonly LocalChart[]): Promise<void> {
  const db = await openDb();
  try {
    const row: Row = { id: KEY, json: chartsToJson(charts) };
    await request(db.transaction(STORE, "readwrite").objectStore(STORE).put(row));
  } finally {
    db.close();
  }
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error(translate("indexeddb")));
  });
}

import { readMigratedItem, removeMigratedItem } from "../prefs/legacyProductStorage";

/** Tiny key/value port so tests never touch the browser. */
export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const LEARN_STORAGE_KEY = "drumtrainer.learn.v1";

export class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();

  get(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  set(key: string, value: string) {
    this.values.set(key, value);
  }

  remove(key: string) {
    this.values.delete(key);
  }
}

export const learnLocalStorage: KeyValueStorage = {
  get(key) {
    try {
      const storage = globalThis.localStorage;
      if (!storage) return null;
      return readMigratedItem(
        (itemKey) => storage.getItem(itemKey),
        (itemKey, value) => storage.setItem(itemKey, value),
        (itemKey) => storage.removeItem(itemKey),
        key,
      );
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      /* private mode or a full disk */
    }
  },
  remove(key) {
    try {
      const storage = globalThis.localStorage;
      if (!storage) return;
      removeMigratedItem((itemKey) => storage.removeItem(itemKey), key);
    } catch {
      /* private mode */
    }
  },
};

import { translate } from "../i18n/runtime";
import type { KeyValueStorage } from "../learn/storage";
import { learnLocalStorage } from "../learn/storage";

export const GEMINI_KEY_STORAGE_KEY = "drumtrainer.studio.geminiKey.v1";

export function readGeminiApiKey(storage: KeyValueStorage = learnLocalStorage): string | null {
  const value = storage.get(GEMINI_KEY_STORAGE_KEY)?.trim() ?? "";
  return value ? value : null;
}

export function saveGeminiApiKey(key: string, storage: KeyValueStorage = learnLocalStorage): { ok: true } | { ok: false; error: string } {
  const trimmed = key.trim();
  if (!trimmed) return { ok: false, error: translate("cole_a_chave_do_gemini_antes_de_salvar") };
  if (trimmed.length < 20) return { ok: false, error: translate("essa_chave_parece_curta_demais_confira_se_copiou_a_chave") };
  storage.set(GEMINI_KEY_STORAGE_KEY, trimmed);
  return { ok: true };
}

export function clearGeminiApiKey(storage: KeyValueStorage = learnLocalStorage): void {
  storage.remove(GEMINI_KEY_STORAGE_KEY);
}

export function hasGeminiApiKey(storage: KeyValueStorage = learnLocalStorage): boolean {
  return readGeminiApiKey(storage) != null;
}

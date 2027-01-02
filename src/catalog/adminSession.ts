export const ADMIN_TOKEN_SESSION_KEY = "drumtrainer.drummaster.adminToken";

export function isDrumMasterAdminRoute(search: string): boolean {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("admin") === "drummaster";
}

export function readAdminToken(storage: Pick<Storage, "getItem"> | null = safeSession()): string {
  try {
    return storage?.getItem(ADMIN_TOKEN_SESSION_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeAdminToken(token: string, storage: Pick<Storage, "setItem" | "removeItem"> | null = safeSession()): void {
  if (!storage) return;
  const trimmed = token.trim();
  if (!trimmed) storage.removeItem(ADMIN_TOKEN_SESSION_KEY);
  else storage.setItem(ADMIN_TOKEN_SESSION_KEY, trimmed);
}

function safeSession(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

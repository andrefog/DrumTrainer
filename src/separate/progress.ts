import { translate } from "../i18n/runtime";
/** Remaining time from a 0–1 progress fraction. Null until the rate is meaningful. */
export function etaMs(elapsedMs: number, progress: number): number | null {
  if (!(elapsedMs >= 0) || !(progress > 0.02) || !(progress < 1)) return null;
  return (elapsedMs / progress) * (1 - progress);
}

export function formatEta(ms: number | null): string {
  if (ms == null || !Number.isFinite(ms)) return "";
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return translate("s", { seconds });
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return translate("min_s", { minutes, v1: rest.toString().padStart(2, "0") });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return translate("kb", { v0: (bytes / 1024).toFixed(1) });
  if (bytes < 1024 * 1024 * 1024) return translate("mb", { v0: (bytes / (1024 * 1024)).toFixed(1) });
  return translate("gb", { v0: (bytes / (1024 * 1024 * 1024)).toFixed(2) });
}

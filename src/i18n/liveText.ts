/** Bind a string field that re-reads on every access so locale changes stay visible. */
export function defineLiveText(target: object, key: string, read: () => string): void {
  Object.defineProperty(target, key, {
    configurable: true,
    enumerable: true,
    get: read,
  });
}

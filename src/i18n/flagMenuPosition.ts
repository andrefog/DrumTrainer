export type FlagMenuBox = {
  left: number;
  top: number;
  width: number;
};

/** Place the flag menu inside the viewport, including when the trigger sits on the left edge. */
export function placeFlagMenu(
  button: { left: number; right: number; bottom: number },
  viewport: { width: number; height: number },
  align: "left" | "right",
): FlagMenuBox {
  const margin = 8;
  const width = Math.min(280, Math.max(160, viewport.width - margin * 2));
  const preferred = align === "left" ? button.left : button.right - width;
  const left = Math.max(margin, Math.min(preferred, viewport.width - width - margin));
  const top = Math.min(button.bottom + 8, Math.max(margin, viewport.height - margin));
  return { left, top, width };
}

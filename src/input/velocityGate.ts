/**
 * Context-sensitive MIDI velocity gate.
 * InputHub only drops hits below the ghost floor; judgment decides whether a
 * weak strike is a ghost hit or pad noise.
 */

export function clampMidiVelocity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(127, Math.round(value)));
}

/**
 * Effective ghost floor never rises above the current normal-note floor, so hits
 * accepted today stay accepted. A configured ghost floor may be lower.
 */
export function effectiveGhostMinVelocity(ghostMinVelocity: number, minVelocity: number): number {
  const ghost = clampMidiVelocity(ghostMinVelocity);
  const normal = clampMidiVelocity(minVelocity);
  return Math.min(ghost, normal);
}

export function shouldDropBelowGhostFloor(velocity: number, ghostMinVelocity: number, minVelocity: number): boolean {
  return velocity < effectiveGhostMinVelocity(ghostMinVelocity, minVelocity);
}

/**
 * Weak strike (`ghostMin <= vel < min`) hits only when that piece expects a ghost.
 * Otherwise it is silent noise: no extra-hit, no accidental pad sound from judgment.
 */
export function acceptsContextualVelocity(input: {
  velocity: number;
  minVelocity: number;
  ghostMinVelocity: number;
  expectedGhost: boolean;
}): boolean {
  const velocity = input.velocity;
  const minVelocity = clampMidiVelocity(input.minVelocity);
  const ghostFloor = effectiveGhostMinVelocity(input.ghostMinVelocity, minVelocity);
  if (velocity < ghostFloor) return false;
  if (velocity >= minVelocity) return true;
  return input.expectedGhost;
}

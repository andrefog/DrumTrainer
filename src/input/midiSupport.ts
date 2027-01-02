import { isNativeMidiAvailable } from "./nativeMidiTransport";

/**
 * Pure Web MIDI compatibility detection.
 * Callers may inject a fake environment so unit tests do not depend on the host browser.
 */

export type MidiSupportStatus =
  | "supported"
  | "insecure_context"
  | "ios_unsupported"
  | "safari_desktop_unsupported"
  | "browser_unsupported";

export type MidiSupportState = {
  status: MidiSupportStatus;
};

export type MidiSupportEnv = {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  isSecureContext?: boolean;
  hasRequestMIDIAccess?: boolean;
  hasNativeMidi?: boolean;
};

const IOS_UA = /iPhone|iPad|iPod/i;
const SAFARI_UA = /Safari/i;
const NON_SAFARI_CHROMIUM_UA = /Chrome|Chromium|Edg|OPR/i;

function readLiveEnv(): Required<MidiSupportEnv> {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  const hasWindow = typeof window !== "undefined";
  return {
    userAgent: nav?.userAgent ?? "",
    platform: nav?.platform ?? "",
    maxTouchPoints: typeof nav?.maxTouchPoints === "number" ? nav.maxTouchPoints : 0,
    // Node/test hosts have no window; treat them as a secure context so UA rules still apply.
    isSecureContext: hasWindow ? window.isSecureContext !== false : true,
    hasRequestMIDIAccess: typeof nav?.requestMIDIAccess === "function",
    hasNativeMidi: isNativeMidiAvailable(),
  };
}

function resolveEnv(env?: MidiSupportEnv): Required<MidiSupportEnv> {
  const live = readLiveEnv();
  if (!env) return live;
  return {
    userAgent: env.userAgent ?? live.userAgent,
    platform: env.platform ?? live.platform,
    maxTouchPoints: env.maxTouchPoints ?? live.maxTouchPoints,
    isSecureContext: env.isSecureContext ?? live.isSecureContext,
    hasRequestMIDIAccess: env.hasRequestMIDIAccess ?? live.hasRequestMIDIAccess,
    hasNativeMidi: env.hasNativeMidi ?? live.hasNativeMidi,
  };
}

/** iPhone/iPad/iPod UA, plus iPadOS desktop mode (`MacIntel` + multi-touch). */
export function isIosLikeDevice(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  if (IOS_UA.test(userAgent)) return true;
  return platform === "MacIntel" && maxTouchPoints > 1;
}

/** Desktop Safari on macOS: Safari UA without Chromium tokens, and not a touch iPad. */
export function isSafariDesktopMac(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  if (maxTouchPoints > 1) return false;
  if (!SAFARI_UA.test(userAgent) || NON_SAFARI_CHROMIUM_UA.test(userAgent)) return false;
  return platform === "MacIntel" || /Macintosh|Mac OS X/i.test(userAgent);
}

/**
 * Classify whether this environment can use Web MIDI for a USB drum kit.
 *
 * Order:
 * 1. Insecure HTTP (LAN) — Web MIDI requires https:// or http://localhost.
 * 2. `requestMIDIAccess` present — Chrome/Edge/Brave/Opera, and MIDIWeb Browser on iOS.
 * 3. iOS / iPadOS without the API.
 * 4. Desktop Safari on macOS.
 * 5. Any other browser without Web MIDI.
 */
export function detectMidiSupport(env?: MidiSupportEnv): MidiSupportState {
  const resolved = resolveEnv(env);

  if (resolved.hasNativeMidi) {
    return { status: "supported" };
  }
  if (!resolved.isSecureContext) {
    return { status: "insecure_context" };
  }
  if (resolved.hasRequestMIDIAccess) {
    return { status: "supported" };
  }
  if (isIosLikeDevice(resolved.userAgent, resolved.platform, resolved.maxTouchPoints)) {
    return { status: "ios_unsupported" };
  }
  if (isSafariDesktopMac(resolved.userAgent, resolved.platform, resolved.maxTouchPoints)) {
    return { status: "safari_desktop_unsupported" };
  }
  return { status: "browser_unsupported" };
}

export function isMidiSupported(state: MidiSupportState = detectMidiSupport()): boolean {
  return state.status === "supported";
}

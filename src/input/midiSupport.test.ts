import { describe, expect, it } from "vitest";
import { detectMidiSupport } from "./midiSupport";

const IPHONE_SAFARI_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/122.0.6261.89 Mobile/15E148 Safari/604.1";
const IPADOS_DESKTOP_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
const SAFARI_MAC_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
const FIREFOX_ANDROID_UA = "Mozilla/5.0 (Android 14; Mobile; rv:122.0) Gecko/122.0 Firefox/122.0";
const CHROME_ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.64 Mobile Safari/537.36";
const MIDIWEB_IOS_UA =
  "Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MIDIWeb/2.6";

describe("detectMidiSupport", () => {
  it("returns supported for Chrome on Android and MIDIWeb Browser when requestMIDIAccess exists", () => {
    expect(
      detectMidiSupport({
        userAgent: CHROME_ANDROID_UA,
        platform: "Linux armv8l",
        maxTouchPoints: 5,
        isSecureContext: true,
        hasRequestMIDIAccess: true,
      }),
    ).toEqual({ status: "supported" });

    expect(
      detectMidiSupport({
        userAgent: MIDIWEB_IOS_UA,
        platform: "iPad",
        maxTouchPoints: 5,
        isSecureContext: true,
        hasRequestMIDIAccess: true,
      }),
    ).toEqual({ status: "supported" });
  });

  it("returns ios_unsupported for iPhone Safari and Chrome on iOS without requestMIDIAccess", () => {
    expect(
      detectMidiSupport({
        userAgent: IPHONE_SAFARI_UA,
        platform: "iPhone",
        maxTouchPoints: 5,
        isSecureContext: true,
        hasRequestMIDIAccess: false,
      }),
    ).toEqual({ status: "ios_unsupported" });

    expect(
      detectMidiSupport({
        userAgent: IPHONE_CHROME_UA,
        platform: "iPhone",
        maxTouchPoints: 5,
        isSecureContext: true,
        hasRequestMIDIAccess: false,
      }),
    ).toEqual({ status: "ios_unsupported" });
  });

  it("returns ios_unsupported for iPadOS desktop mode (MacIntel + maxTouchPoints > 1)", () => {
    expect(
      detectMidiSupport({
        userAgent: IPADOS_DESKTOP_UA,
        platform: "MacIntel",
        maxTouchPoints: 5,
        isSecureContext: true,
        hasRequestMIDIAccess: false,
      }),
    ).toEqual({ status: "ios_unsupported" });
  });

  it("returns safari_desktop_unsupported for Safari on macOS (MacIntel + maxTouchPoints: 0)", () => {
    expect(
      detectMidiSupport({
        userAgent: SAFARI_MAC_UA,
        platform: "MacIntel",
        maxTouchPoints: 0,
        isSecureContext: true,
        hasRequestMIDIAccess: false,
      }),
    ).toEqual({ status: "safari_desktop_unsupported" });
  });

  it("returns browser_unsupported for Firefox on Android", () => {
    expect(
      detectMidiSupport({
        userAgent: FIREFOX_ANDROID_UA,
        platform: "Linux armv8l",
        maxTouchPoints: 5,
        isSecureContext: true,
        hasRequestMIDIAccess: false,
      }),
    ).toEqual({ status: "browser_unsupported" });
  });

  it("returns insecure_context for HTTP on the local network even if the MIDI API exists", () => {
    expect(
      detectMidiSupport({
        userAgent: CHROME_ANDROID_UA,
        platform: "Linux armv8l",
        maxTouchPoints: 5,
        isSecureContext: false,
        hasRequestMIDIAccess: true,
      }),
    ).toEqual({ status: "insecure_context" });
  });
});

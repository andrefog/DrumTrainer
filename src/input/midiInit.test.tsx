import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioClock } from "../audio/AudioClock";
import { Synth } from "../audio/Synth";
import { HitJudge } from "../judge/HitJudge";
import { defaultGlobalSettings } from "../prefs/globalSettings";
import { ScoreLoop } from "../score/ScoreLoop";
import { GlobalMidiTab } from "../ui/settings/GlobalMidiTab";
import { classifyMidiInitError, InputHub } from "./InputHub";

function createHub() {
  const clock = new AudioClock();
  const synth = new Synth(clock);
  const loop = new ScoreLoop(clock, synth);
  const judge = new HitJudge(clock, synth, loop);
  return new InputHub(clock, judge);
}

describe("Web MIDI initialization, error classification, and auto-recovery", () => {
  const origRequestMidi = navigator.requestMIDIAccess;
  const origPermissions = navigator.permissions;

  afterEach(() => {
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: origRequestMidi,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "permissions", {
      value: origPermissions,
      configurable: true,
      writable: true,
    });
    vi.restoreAllMocks();
  });

  it("classifies ONLY SecurityError and NotAllowedError as 'denied' and preserves real name/message for all other errors", () => {
    expect(classifyMidiInitError(Object.assign(new Error("blocked"), { name: "SecurityError" }))).toEqual({
      status: "denied",
      detail: "SecurityError: blocked",
    });
    expect(classifyMidiInitError(Object.assign(new Error("not allowed"), { name: "NotAllowedError" }))).toEqual({
      status: "denied",
      detail: "NotAllowedError: not allowed",
    });
    expect(classifyMidiInitError(Object.assign(new Error("device busy"), { name: "AbortError" }))).toEqual({
      status: "error",
      detail: "AbortError: device busy",
    });
    expect(classifyMidiInitError(new TypeError("bad state"))).toEqual({
      status: "error",
      detail: "TypeError: bad state",
    });
  });

  it("always calls requestMIDIAccess({ sysex: false }) and separates port-attachment errors from permission denial", async () => {
    const requestSpy = vi.fn().mockRejectedValue(Object.assign(new Error("USB service crashed"), { name: "AbortError" }));
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: requestSpy,
      configurable: true,
      writable: true,
    });

    const hub = createHub();
    const statuses: Array<[string, string | null | undefined]> = [];
    hub.listeners.onStatus = (status, err) => statuses.push([status, err]);

    const ok1 = await hub.initMidi();
    expect(ok1).toBe(false);
    expect(requestSpy).toHaveBeenCalledWith({ sysex: false });
    expect(hub.status).toBe("error");
    expect(hub.midiError).toBe("AbortError: USB service crashed");
    expect(statuses[statuses.length - 1]).toEqual(["error", "AbortError: USB service crashed"]);

    // Now simulate requestMIDIAccess succeeding, but port attachment throwing a TypeError:
    // must report 'error' (never 'denied')!
    requestSpy.mockResolvedValue({
      inputs: {
        values() {
          throw new TypeError("inputs iterator failed");
        },
      },
      onstatechange: null,
    });
    const ok2 = await hub.initMidi(true);
    expect(ok2).toBe(false);
    expect(hub.status).toBe("error");
    expect(hub.midiError).toBe("TypeError: inputs iterator failed");
  });

  it("auto-reconnects via navigator.permissions.query({ name: 'midi' }) onchange when permission becomes granted", async () => {
    const fakeInput = {
      id: "alesis-1",
      name: "Alesis Nitro Pro",
      manufacturer: "Alesis",
      state: "connected",
      onmidimessage: null,
    };
    const requestSpy = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("denied initially"), { name: "NotAllowedError" }))
      .mockResolvedValueOnce({
        inputs: new Map([["alesis-1", fakeInput]]),
        onstatechange: null,
      });
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: requestSpy,
      configurable: true,
      writable: true,
    });

    const permStatus: { state: string; onchange: (() => void) | null } = {
      state: "denied",
      onchange: null,
    };
    Object.defineProperty(navigator, "permissions", {
      value: {
        query: vi.fn().mockResolvedValue(permStatus),
      },
      configurable: true,
      writable: true,
    });

    const hub = createHub();
    await hub.init();
    expect(hub.status).toBe("denied");

    // User flips site permission to Allowed in Chrome Android without reloading the tab
    permStatus.state = "granted";
    permStatus.onchange?.();
    await new Promise((r) => setTimeout(r, 10));

    expect(requestSpy).toHaveBeenCalledTimes(2);
    expect(hub.status).toBe("connected");
    expect(hub.selectedId).toBe("alesis-1");
  });

  it("renders 'Tentar conectar MIDI novamente', displays the real browser error, and exposes kick sensitivity in GlobalMidiTab", () => {
    const html = renderToStaticMarkup(
      <GlobalMidiTab
        settings={defaultGlobalSettings().midi}
        devices={[]}
        selectedDeviceId=""
        midiStatus="error"
        midiError="InvalidStateError: MIDI backend unavailable"
        midiMonitor=""
        lastMidiEvent={null}
        onSelectDevice={() => {}}
        onRefreshDevices={() => {}}
        onReconnectMidi={() => {}}
        onChange={() => {}}
      />,
    );
    expect(html).toContain("Tentar conectar MIDI novamente");
    expect(html).toContain("Erro ao conectar MIDI");
    expect(html).toContain("InvalidStateError: MIDI backend unavailable");
    expect(html).toContain("Ajuste de sensibilidade do bumbo");
    expect(html).toContain("Restaurar padrão (24)");
  });

  it("awaits input.open() on Windows Web MIDI and auto-connects the single detected port or saved preferred port", async () => {
    const nitroInput = {
      id: "alesis-nitro-win",
      name: "Alesis Nitro Pro",
      manufacturer: "Alesis",
      state: "connected",
      connection: "closed",
      onmidimessage: null as ((ev: MIDIMessageEvent) => void) | null,
      open: vi.fn(async function (this: { connection: string }) {
        this.connection = "open";
        return this;
      }),
    };
    const otherInput = {
      id: "usb-other",
      name: "Generic USB MIDI",
      manufacturer: "",
      state: "connected",
      connection: "closed",
      onmidimessage: null as ((ev: MIDIMessageEvent) => void) | null,
      open: vi.fn(async function (this: { connection: string }) {
        this.connection = "open";
        return this;
      }),
    };
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: vi.fn().mockResolvedValue({
        inputs: new Map([
          [otherInput.id, otherInput],
          [nitroInput.id, nitroInput],
        ]),
        onstatechange: null,
      }),
      configurable: true,
      writable: true,
    });

    const hub = createHub();
    hub.setPreferredDeviceId("alesis-nitro-win");
    const ok = await hub.initMidi();
    expect(ok).toBe(true);
    expect(nitroInput.open).toHaveBeenCalledTimes(1);
    expect(otherInput.open).not.toHaveBeenCalled();
    expect(hub.status).toBe("connected");
    expect(hub.selectedId).toBe("alesis-nitro-win");
    expect(nitroInput.onmidimessage).not.toBeNull();
  });

  it("never marks a port as selected if input.open() fails or remains closed, and GlobalMidiTab keeps select empty while available", async () => {
    const stuckInput = {
      id: "alesis-stuck",
      name: "Alesis Nitro Pro",
      manufacturer: "Alesis",
      state: "connected",
      connection: "closed",
      onmidimessage: null as ((ev: MIDIMessageEvent) => void) | null,
      open: vi.fn(async function (this: { connection: string }) {
        // Port failed to transition to "open" (e.g. locked by another Windows app)
        this.connection = "closed";
        return this;
      }),
    };
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: vi.fn().mockResolvedValue({
        inputs: new Map([[stuckInput.id, stuckInput]]),
        onstatechange: null,
      }),
      configurable: true,
      writable: true,
    });

    const hub = createHub();
    await hub.initMidi();
    expect(stuckInput.open).toHaveBeenCalledTimes(1);
    expect(hub.selectedId).toBe("");
    expect(hub.activeInput).toBeNull();
    expect(hub.status).toBe("available");
    expect(stuckInput.onmidimessage).toBeNull();

    // Even if stale selectedDeviceId were passed while status is "available", GlobalMidiTab must NOT show the device as selected
    const html = renderToStaticMarkup(
      <GlobalMidiTab
        settings={defaultGlobalSettings().midi}
        devices={[{ id: "alesis-stuck", name: "Alesis Nitro Pro", manufacturer: "Alesis" }]}
        selectedDeviceId="alesis-stuck"
        midiStatus="available"
        midiMonitor=""
        lastMidiEvent={null}
        onSelectDevice={() => {}}
        onRefreshDevices={() => {}}
        onChange={() => {}}
      />,
    );
    expect(html).toContain("MIDI detectado (selecione abaixo)");
    expect(html).toContain('<option value="" selected="">');
    expect(html).not.toContain('<option value="alesis-stuck" selected="">');
  });
});

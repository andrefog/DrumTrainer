import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioClock } from "../audio/AudioClock";
import { Synth } from "../audio/Synth";
import { hitTrace } from "../debug/hitTrace";
import { HitJudge } from "../judge/HitJudge";
import { defaultGlobalSettings } from "../prefs/globalSettings";
import { ScoreLoop } from "../score/ScoreLoop";
import type { Score } from "../types/score";
import { GlobalMidiTab } from "../ui/settings/GlobalMidiTab";
import { InputHub } from "./InputHub";
import type { MidiTransportStats, NativeMidiMode } from "./midiTransport";
import {
  isNativeMidiAvailable,
  NativeMidiTransport,
  type NativeMidiBatchEvent,
  type NativeMidiConnectionEvent,
  type NativeMidiPlugin,
} from "./nativeMidiTransport";

function makeScore(pieces: Score["notes"][number]["piece"][]): Score {
  return {
    version: 1,
    title: "Native Android Chord Test",
    bpm: 120,
    timeSignature: [4, 4],
    audio: { drums: null, backing: null },
    sections: [{ id: "s0", name: "Groove", startBar: 0, barCount: 4, kind: "groove" }],
    notes: pieces.map((piece) => ({ bar: 1, t: 0, piece, vel: 100 })),
  };
}

function createFakeNativePlugin(initialMode: NativeMidiMode = "usb-raw") {
  let mode: NativeMidiMode = initialMode;
  let batchListener: ((event: NativeMidiBatchEvent) => void) | null = null;
  let connListener: ((event: NativeMidiConnectionEvent) => void) | null = null;

  const stats: MidiTransportStats = {
    mode,
    connected: true,
    deviceName: "Alesis Nitro Pro",
    vendorId: 0x13b2,
    productId: 0x0065,
    maxPacketSize: 64,
    rawBulkReads: 42,
    rawUsbPackets: 128,
    rawNoteOnCount: 15,
    rawNoteOffCount: 15,
    clockFilteredCount: 98,
    multiPacketReads: 4,
    usbReadErrors: 0,
  };

  const makeState = () => ({
    mode,
    status: "connected" as const,
    connected: true,
    deviceId: `usb:alesis:${mode}`,
    deviceName: "Alesis Nitro Pro",
    manufacturer: "Alesis",
    devices: [{ id: `usb:alesis:${mode}`, name: "Alesis Nitro Pro", manufacturer: "Alesis" }],
    stats: { ...stats, mode },
  });

  const plugin: NativeMidiPlugin = {
    start: vi.fn(async (opts: { mode: NativeMidiMode }) => {
      mode = opts.mode;
      stats.mode = mode;
      return makeState();
    }),
    stop: vi.fn(async () => {}),
    setMode: vi.fn(async (opts: { mode: NativeMidiMode }) => {
      mode = opts.mode;
      stats.mode = mode;
      return makeState();
    }),
    reconnect: vi.fn(async () => makeState()),
    getStats: vi.fn(async () => ({ ...stats, mode })),
    resetStats: vi.fn(async () => {
      stats.rawBulkReads = 0;
      stats.rawUsbPackets = 0;
      stats.rawNoteOnCount = 0;
      stats.rawNoteOffCount = 0;
      stats.clockFilteredCount = 0;
      stats.multiPacketReads = 0;
      stats.usbReadErrors = 0;
    }),
    addListener: vi.fn(async (eventName: string, listener: unknown) => {
      if (eventName === "midiBatch") {
        batchListener = listener as (event: NativeMidiBatchEvent) => void;
      } else if (eventName === "connectionChanged") {
        connListener = listener as (event: NativeMidiConnectionEvent) => void;
      }
      return {
        remove: vi.fn(async () => {
          if (eventName === "midiBatch") batchListener = null;
          if (eventName === "connectionChanged") connListener = null;
        }),
      };
    }) as NativeMidiPlugin["addListener"],
  };

  return {
    plugin,
    stats,
    emitBatch: (event: NativeMidiBatchEvent) => batchListener?.(event),
    emitConnection: (event: NativeMidiConnectionEvent) => connListener?.(event),
  };
}

describe("NativeMidiTransport, Web MIDI fallback, Trace v2 export, and Device UI", () => {
  const origRequestMidi = navigator.requestMIDIAccess;

  afterEach(() => {
    hitTrace.stop();
    hitTrace.clear();
    hitTrace.setContextProvider(null);
    hitTrace.setNativeStatsBridge(null);
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: origRequestMidi,
      configurable: true,
      writable: true,
    });
    vi.restoreAllMocks();
  });

  it("1. delivers a 3-note simultaneous midiBatch through InputHub preserving velocity, timestamp, and chord hits", async () => {
    let fakeNowSec = 2.0; // beat 4 at 120 BPM
    const clock = new AudioClock();
    clock.setBpm(120);
    clock.playing = true;
    clock.paused = false;
    vi.spyOn(clock, "now").mockImplementation(() => fakeNowSec);
    vi.spyOn(clock, "effectiveNow").mockImplementation(() => fakeNowSec);
    vi.spyOn(clock, "currentBeat").mockImplementation(() => fakeNowSec * 2);
    vi.spyOn(clock, "effectiveBeat").mockImplementation(() => fakeNowSec * 2);
    vi.spyOn(clock, "timeForBeat").mockImplementation((beat) => beat * 0.5);
    vi.spyOn(clock, "beatDuration").mockImplementation(() => 0.5);

    const synth = new Synth(clock);
    const loop = new ScoreLoop(clock, synth);
    loop.load(makeScore(["kick", "snare", "tom_floor"]), true);
    loop.ensureFuture(4);

    const judge = new HitJudge(clock, synth, loop);
    judge.difficulty = "baqueta";

    const fake = createFakeNativePlugin("usb-raw");
    let hubRef: InputHub | null = null;
    const transport = new NativeMidiTransport(
      {
        onBatch: (messages, packetBytes) => hubRef?.receiveMidiBatch(messages, packetBytes),
      },
      { initialMode: "usb-raw", plugin: fake.plugin },
    );
    const hub = new InputHub(clock, judge, { nativeTransport: transport });
    hubRef = hub;
    hub.setDebounceMs(25);
    hub.setMinVelocity(4);

    const ok = await hub.initMidi();
    expect(ok).toBe(true);
    expect(hub.getMidiTransportId()).toBe("android-usb-raw");
    expect(hub.isNativeMidiActive()).toBe(true);

    vi.spyOn(performance, "now").mockReturnValue(50_005);
    hitTrace.clear();
    hitTrace.start();

    // Emit 3 simultaneous chord notes in a single native midiBatch (kick 36, snare 38, floor tom 43)
    fake.emitBatch({
      packetBytes: 64,
      messages: [
        [0x99, 36, 118, 50_000],
        [0x99, 38, 104, 50_001],
        [0x99, 43, 91, 50_002],
      ],
    });

    expect(judge.perfect).toBe(3);
    expect(loop.active.every((n) => n.hit)).toBe(true);

    const inputs = hitTrace.getEvents().filter((ev) => ev.type === "INPUT");
    expect(inputs).toHaveLength(3);
    expect(inputs.map((e) => e.velocity)).toEqual([118, 104, 91]);
    expect(inputs.map((e) => e.midiEventTimeStamp)).toEqual([50_000, 50_001, 50_002]);
    expect(inputs.map((e) => e.callbackLagMs)).toEqual([5, 4, 3]);

    // Switching runtime mode from usb-raw -> midi-manager updates transport ID cleanly
    const switched = await hub.setNativeMidiMode("midi-manager");
    expect(switched).toBe(true);
    expect(fake.plugin.setMode).toHaveBeenCalledWith({ mode: "midi-manager" });
    expect(hub.getMidiTransportId()).toBe("android-midi-manager");
  });

  it("2. stays on standard Web MIDI outside native Capacitor Android with zero regressions", async () => {
    expect(isNativeMidiAvailable()).toBe(false);

    const fakeInput = {
      id: "alesis-web-1",
      name: "Alesis Nitro Pro",
      manufacturer: "Alesis",
      state: "connected",
      connection: "open",
      onmidimessage: null as ((ev: MIDIMessageEvent) => void) | null,
      open: vi.fn(async function (this: unknown) {
        return this;
      }),
    };
    const requestSpy = vi.fn().mockResolvedValue({
      inputs: new Map([[fakeInput.id, fakeInput]]),
      onstatechange: null,
    });
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: requestSpy,
      configurable: true,
      writable: true,
    });

    const clock = new AudioClock();
    const synth = new Synth(clock);
    const loop = new ScoreLoop(clock, synth);
    const judge = new HitJudge(clock, synth, loop);
    const hub = new InputHub(clock, judge);

    expect(hub.isNativeMidiActive()).toBe(false);
    expect(hub.getMidiTransportId()).toBe("web-midi");
    expect(hub.getNativeMidiMode()).toBeNull();

    const ok = await hub.initMidi();
    expect(ok).toBe(true);
    expect(requestSpy).toHaveBeenCalledWith({ sysex: false });
    expect(hub.status).toBe("connected");
    expect(hub.selectedId).toBe("alesis-web-1");
  });

  it("3. exports midiTransport and nativeMidiStats in Trace v2 JSON and resets native stats on trace start", async () => {
    const fake = createFakeNativePlugin("usb-raw");
    const transport = new NativeMidiTransport(
      { onBatch: () => {} },
      { initialMode: "usb-raw", plugin: fake.plugin },
    );
    await transport.init();

    hitTrace.setContextProvider(() => ({
      songTitle: "Seven Nation Army",
      bpm: 124,
      mode: "play",
      outputLatencyMs: 0,
      crosstalkEnabled: true,
      minVelocity: 4,
      debounceMs: 25,
      isPlaying: true,
      midiTransport: transport.id,
    }));
    hitTrace.setNativeStatsBridge({
      getCachedStats: () => transport.getLastStats(),
      refreshStats: () => transport.getStats(),
      resetStats: () => transport.resetStats(),
    });

    hitTrace.clear();
    hitTrace.start();
    // Starting a new trace resets Kotlin counters automatically
    expect(fake.plugin.resetStats).toHaveBeenCalledTimes(1);

    // Simulate Kotlin counters accumulating during the song
    fake.stats.rawBulkReads = 120;
    fake.stats.rawUsbPackets = 540;
    fake.stats.rawNoteOnCount = 64;
    fake.stats.clockFilteredCount = 412;
    fake.stats.multiPacketReads = 18;

    const refreshed = await hitTrace.refreshNativeStats();
    const json = JSON.parse(hitTrace.exportJson(refreshed));
    expect(json.version).toBe(2);
    expect(json.context.midiTransport).toBe("android-usb-raw");
    expect(json.nativeMidiStats).toMatchObject({
      mode: "usb-raw",
      connected: true,
      deviceName: "Alesis Nitro Pro",
      rawBulkReads: 120,
      rawUsbPackets: 540,
      rawNoteOnCount: 64,
      clockFilteredCount: 412,
      multiPacketReads: 18,
    });

    const summary = hitTrace.formatSummaryText(25, refreshed);
    expect(summary).toContain("Transport: android-usb-raw");
    expect(summary).toContain("rawNoteOn=64");
    expect(summary).toContain("clock0xF8Filtered=412");
    expect(summary).toContain("multiPktReads=18");
  });

  it("4. renders native transport badge, mode selector, Reconnect USB button, and live counters in GlobalMidiTab", () => {
    const html = renderToStaticMarkup(
      <GlobalMidiTab
        settings={defaultGlobalSettings().midi}
        devices={[{ id: "usb:alesis", name: "Alesis Nitro Pro", manufacturer: "Alesis" }]}
        selectedDeviceId="usb:alesis"
        midiStatus="connected"
        midiTransport="android-usb-raw"
        isNativeMidi
        nativeMidiMode="usb-raw"
        initialNativeStats={{
          mode: "usb-raw",
          connected: true,
          deviceName: "Alesis Nitro Pro",
          vendorId: 0x13b2,
          productId: 0x0065,
          maxPacketSize: 64,
          rawBulkReads: 50,
          rawUsbPackets: 200,
          rawNoteOnCount: 33,
          rawNoteOffCount: 33,
          clockFilteredCount: 134,
          multiPacketReads: 9,
          usbReadErrors: 0,
        }}
        midiMonitor="Conectado: Alesis Nitro Pro"
        lastMidiEvent={null}
        onSelectDevice={() => {}}
        onRefreshDevices={() => {}}
        onReconnectMidi={() => {}}
        onSetNativeMidiMode={() => {}}
        onChange={() => {}}
      />,
    );

    expect(html).toContain("USB Direto (Nativo)");
    expect(html).toContain("Android MidiManager");
    expect(html).toContain("Reconectar USB");
    expect(html).toContain("NoteOn USB: 33");
    expect(html).toContain("Clock 0xF8 filtrado: 134");
    expect(html).toContain("Acordes no mesmo pacote: 9");
  });
});

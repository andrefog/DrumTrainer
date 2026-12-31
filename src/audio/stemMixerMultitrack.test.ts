import { describe, expect, it, vi } from "vitest";
import { AudioClock } from "./AudioClock";
import { StemMixer } from "./StemMixer";

type Started = {
  when: number;
  offset: number;
  rate: number;
  buffer: AudioBuffer | null;
};

function fakeBuffer(durationSec: number, sampleRate = 48000): AudioBuffer {
  const length = Math.max(1, Math.round(durationSec * sampleRate));
  const channel = new Float32Array(length);
  return {
    duration: durationSec,
    length,
    sampleRate,
    numberOfChannels: 2,
    getChannelData: () => channel,
  } as unknown as AudioBuffer;
}

function createMixerHarness() {
  const started: Started[] = [];
  const gains: Array<{ gain: { value: number }; id: number }> = [];
  let gainSeq = 0;
  const gainParam = () => ({
    value: 1,
    cancelScheduledValues: () => {},
    setValueAtTime: (value: number) => {
      param.value = value;
    },
    linearRampToValueAtTime: (value: number) => {
      param.value = value;
    },
  });
  let param: ReturnType<typeof gainParam>;
  const fakeCtx = {
    state: "running",
    currentTime: 2,
    sampleRate: 48000,
    destination: {},
    createGain: () => {
      param = gainParam();
      const node = { gain: param, connect: () => {}, disconnect: () => {}, id: ++gainSeq };
      gains.push(node);
      return node;
    },
    createDynamicsCompressor: () => ({
      threshold: { value: 0 },
      knee: { value: 0 },
      ratio: { value: 1 },
      attack: { value: 0 },
      release: { value: 0 },
      connect: () => {},
      disconnect: () => {},
    }),
    createBufferSource: () => {
      const node = {
        buffer: null as AudioBuffer | null,
        playbackRate: { value: 1 },
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        connect: () => {},
        disconnect: () => {},
        start: (when: number, offset: number) => {
          started.push({ when, offset, rate: node.playbackRate.value, buffer: node.buffer });
        },
        stop: () => {},
      };
      return node;
    },
  } as unknown as AudioContext;

  const clock = new AudioClock();
  clock.ctx = fakeCtx;
  clock.bpm = 120;
  clock.playing = true;
  clock.paused = false;
  clock.origin = 1;
  clock.playbackRate = 1;
  vi.spyOn(clock, "ensure").mockReturnValue(fakeCtx);
  vi.spyOn(clock, "outputNode").mockReturnValue(fakeCtx.destination as unknown as AudioNode);

  const mixer = new StemMixer(clock);
  return { mixer, clock, started, gains };
}

describe("StemMixer multitrack layers", () => {
  it("routes every drums* stem through the drum bus and leaves guitar, rhythm, vocals, and song playing", () => {
    const { mixer, started } = createMixerHarness();
    const drums1 = fakeBuffer(8);
    const drums2 = fakeBuffer(8);
    const guitar = fakeBuffer(8);
    const rhythm = fakeBuffer(8);
    const vocals = fakeBuffer(8);
    const song = fakeBuffer(8);
    mixer.loadDecodedLayers([
      { name: "drums_1.ogg", bus: "drums", buffer: drums1 },
      { name: "drums_2.ogg", bus: "drums", buffer: drums2 },
      { name: "guitar.ogg", bus: "other", buffer: guitar },
      { name: "rhythm.ogg", bus: "other", buffer: rhythm },
      { name: "vocals.ogg", bus: "vocals", buffer: vocals },
      { name: "song.ogg", bus: "other", buffer: song },
    ]);

    expect(mixer.loadedLayerNames().sort()).toEqual([
      "drums_1.ogg",
      "drums_2.ogg",
      "guitar.ogg",
      "rhythm.ogg",
      "song.ogg",
      "vocals.ogg",
    ]);
    expect(started).toHaveLength(6);

    mixer.setMuted("drums", true);
    mixer.setVolume("drums", 0);
    expect(mixer.getMuteState().drums).toBe(true);
    mixer.syncToTransport();
    const afterMute = started.slice(-6);
    expect(afterMute).toHaveLength(6);
    expect(afterMute.map((item) => item.buffer)).toEqual(expect.arrayContaining([drums1, drums2, guitar, rhythm, vocals, song]));

    mixer.setMuted("drums", false);
    mixer.setVolume("drums", 0.4);
    mixer.setVolume("other", 1);
    mixer.setVolume("vocals", 1);
    expect(mixer.getMuteState().drums).toBe(false);
  });

  it("propagates seek offset and playbackRate to every loaded stem", () => {
    const { mixer, clock, started } = createMixerHarness();
    mixer.loadDecodedLayers([
      { name: "drums.ogg", bus: "drums", buffer: fakeBuffer(10) },
      { name: "guitar.ogg", bus: "other", buffer: fakeBuffer(10) },
      { name: "rhythm.ogg", bus: "other", buffer: fakeBuffer(10) },
      { name: "vocals.ogg", bus: "vocals", buffer: fakeBuffer(10) },
      { name: "song.ogg", bus: "other", buffer: fakeBuffer(10) },
    ]);
    started.length = 0;

    clock.pausedBeats = 4;
    mixer.syncToTransport();
    expect(started).toHaveLength(5);
    const offsets = new Set(started.map((item) => item.offset.toFixed(4)));
    const whens = new Set(started.map((item) => item.when.toFixed(4)));
    expect(offsets.size).toBe(1);
    expect(whens.size).toBe(1);
    expect(started[0]!.offset).toBeGreaterThan(0);

    started.length = 0;
    clock.setPlaybackRate(0.75);
    mixer.syncLiveRate();
    expect(started).toHaveLength(5);
    expect(started.every((item) => item.rate === 0.75)).toBe(true);
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultGlobalSettings } from "../prefs/globalSettings";
import { MidiUnsupportedNotice } from "./MidiUnsupportedNotice";
import { midiUnsupportedCopy } from "./midiUnsupportedCopy";
import { GlobalMidiTab } from "./settings/GlobalMidiTab";

describe("MidiUnsupportedNotice guidance", () => {
  it("renders the iOS card with MIDIWeb Browser copy, copy-link action, and touch/sheet note", () => {
    const html = renderToStaticMarkup(
      <MidiUnsupportedNotice variant="card" support={{ status: "ios_unsupported" }} />,
    );
    expect(html).toContain("Bateria USB não funciona no Safari/Chrome do iPhone e iPad");
    expect(html).toContain("MIDIWeb Browser");
    expect(html).toContain("Open Site as App");
    expect(html).toContain("Copiar link do app");
    expect(html).toContain("toque na tela");
    expect(html).toContain('data-midi-support="ios_unsupported"');
  });

  it("renders Safari Mac, other-browser, and insecure-context cards", () => {
    const safari = renderToStaticMarkup(
      <MidiUnsupportedNotice variant="card" support={{ status: "safari_desktop_unsupported" }} />,
    );
    expect(safari).toContain("Google Chrome");
    expect(safari).toContain("Microsoft Edge");

    const other = renderToStaticMarkup(
      <MidiUnsupportedNotice variant="card" support={{ status: "browser_unsupported" }} />,
    );
    expect(other).toContain("Google Chrome");
    expect(other).toContain("Brave");

    const insecure = renderToStaticMarkup(
      <MidiUnsupportedNotice variant="card" support={{ status: "insecure_context" }} />,
    );
    expect(insecure).toContain("https://");
    expect(insecure).toContain("localhost");
    expect(insecure).not.toContain("Safari");
  });

  it("renders nothing when Web MIDI is supported", () => {
    expect(renderToStaticMarkup(<MidiUnsupportedNotice support={{ status: "supported" }} />)).toBe("");
  });

  it("renders the compact iOS banner with Copiar link and Entendi", () => {
    const html = renderToStaticMarkup(
      <MidiUnsupportedNotice variant="banner" support={{ status: "ios_unsupported" }} />,
    );
    expect(html).toContain("Usando iPad/iPhone? Para conectar a bateria USB, abra no MIDIWeb Browser.");
    expect(html).toContain("Copiar link");
    expect(html).toContain("Entendi");
    expect(html).toContain("Dispensar aviso de MIDI");
  });

  it("places the unsupported card on the Device MIDI tab", () => {
    const html = renderToStaticMarkup(
      <GlobalMidiTab
        settings={defaultGlobalSettings().midi}
        devices={[]}
        selectedDeviceId=""
        midiStatus="unsupported"
        midiMonitor=""
        lastMidiEvent={null}
        onSelectDevice={() => {}}
        onRefreshDevices={() => {}}
        onChange={() => {}}
      />,
    );
    // Node test host has no requestMIDIAccess, so the live detector shows guidance.
    expect(html).toContain("data-midi-support=");
    expect(html).toContain("Copiar link do app");
    expect(midiUnsupportedCopy("ios_unsupported")?.title).toContain("iPhone e iPad");
  });
});

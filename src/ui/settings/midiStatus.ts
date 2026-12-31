import { translate } from "../../i18n/runtime";
import type { MidiDevice } from "../../input/InputHub";
import type { MidiStatus } from "../../input/midiMap";

export function midiStatusSummary(
  status: MidiStatus,
  devices: readonly MidiDevice[],
  selectedId: string,
): {
  connected: boolean;
  deviceName: string;
  label: string;
} {
  const selected = selectedId ? devices.find((d) => d.id === selectedId) ?? null : null;
  if (status === "connected" && selected) {
    return {
      connected: true,
      deviceName: selected.name,
      label: translate("usb_midi_conectado"),
    };
  }
  if (status === "available" && devices.length > 0) {
    return {
      connected: false,
      deviceName: devices[0].name,
      label: translate("midi_detectado_selecione_abaixo"),
    };
  }
  if (status === "unsupported") {
    return {
      connected: false,
      deviceName: translate("teclado_toque"),
      label: translate("web_midi_indisponivel"),
    };
  }
  if (status === "denied") {
    return {
      connected: false,
      deviceName: translate("teclado_toque"),
      label: translate("permissao_midi_negada"),
    };
  }
  if (status === "error") {
    return {
      connected: false,
      deviceName: translate("teclado_toque"),
      label: translate("erro_ao_conectar_midi"),
    };
  }
  return {
    connected: false,
    deviceName: translate("modo_teclado_toque"),
    label: translate("nenhuma_bateria_usb_midi"),
  };
}

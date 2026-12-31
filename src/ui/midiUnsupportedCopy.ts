import type { MidiSupportStatus } from "../input/midiSupport";
import { translate } from "../i18n/runtime";

export type MidiUnsupportedCopy = {
  title: string;
  body: string;
  banner: string;
  note: string;
  copyLabel: string;
  copiedLabel: string;
};

/** Localized guidance for each unsupported Web MIDI state. */
export function midiUnsupportedCopy(status: MidiSupportStatus): MidiUnsupportedCopy | null {
  switch (status) {
    case "supported":
      return null;
    case "ios_unsupported":
      return {
        title: translate("midi_ios_titulo"),
        body: translate("midi_ios_corpo"),
        banner: translate("midi_ios_banner"),
        note: translate("midi_usb_toque_ou_partitura"),
        copyLabel: translate("copiar_link_do_app"),
        copiedLabel: translate("link_copiado"),
      };
    case "safari_desktop_unsupported":
      return {
        title: translate("midi_safari_titulo"),
        body: translate("midi_safari_corpo"),
        banner: translate("midi_safari_banner"),
        note: translate("midi_usb_toque_ou_partitura"),
        copyLabel: translate("copiar_link_do_app"),
        copiedLabel: translate("link_copiado"),
      };
    case "browser_unsupported":
      return {
        title: translate("midi_navegador_titulo"),
        body: translate("midi_navegador_corpo"),
        banner: translate("midi_navegador_banner"),
        note: translate("midi_usb_toque_ou_partitura"),
        copyLabel: translate("copiar_link_do_app"),
        copiedLabel: translate("link_copiado"),
      };
    case "insecure_context":
      return {
        title: translate("midi_https_titulo"),
        body: translate("midi_https_corpo"),
        banner: translate("midi_https_banner"),
        note: translate("midi_usb_toque_ou_partitura"),
        copyLabel: translate("copiar_link_do_app"),
        copiedLabel: translate("link_copiado"),
      };
  }
}

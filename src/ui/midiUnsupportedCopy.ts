import type { MidiSupportStatus } from "../input/midiSupport";

export type MidiUnsupportedCopy = {
  title: string;
  body: string;
  banner: string;
  note: string;
  copyLabel: string;
  copiedLabel: string;
};

const TOUCH_SHEET_NOTE =
  "Você ainda pode tocar com o toque na tela ou seguir a partitura neste navegador.";

const COPY_LABEL = "Copiar link do app";
const COPIED_LABEL = "Link copiado!";

/** PT-BR guidance for each unsupported Web MIDI state. */
export function midiUnsupportedCopy(status: MidiSupportStatus): MidiUnsupportedCopy | null {
  switch (status) {
    case "supported":
      return null;
    case "ios_unsupported":
      return {
        title: "Bateria USB não funciona no Safari/Chrome do iPhone e iPad",
        body: "A Apple bloqueia o acesso MIDI nos navegadores padrão do iOS. Para conectar sua bateria eletrônica via cabo USB, abra este app no MIDIWeb Browser (gratuito na App Store) e ative a opção 'Open Site as App'.",
        banner: "Usando iPad/iPhone? Para conectar a bateria USB, abra no MIDIWeb Browser.",
        note: TOUCH_SHEET_NOTE,
        copyLabel: COPY_LABEL,
        copiedLabel: COPIED_LABEL,
      };
    case "safari_desktop_unsupported":
      return {
        title: "Bateria USB precisa do Chrome ou Edge no Mac",
        body: "O Safari no Mac não oferece Web MIDI. Para conectar sua bateria eletrônica, abra este app no Google Chrome ou no Microsoft Edge e cole o link copiado.",
        banner: "Safari no Mac não conecta a bateria USB. Abra no Google Chrome ou Microsoft Edge.",
        note: TOUCH_SHEET_NOTE,
        copyLabel: COPY_LABEL,
        copiedLabel: COPIED_LABEL,
      };
    case "browser_unsupported":
      return {
        title: "Este navegador não conecta a bateria USB",
        body: "O Web MIDI funciona no Google Chrome (ou no Microsoft Edge / Brave). Abra este app em um desses navegadores para usar a bateria eletrônica via USB.",
        banner: "Este navegador não conecta a bateria USB. Use Google Chrome, Edge ou Brave.",
        note: TOUCH_SHEET_NOTE,
        copyLabel: COPY_LABEL,
        copiedLabel: COPIED_LABEL,
      };
    case "insecure_context":
      return {
        title: "MIDI precisa de HTTPS ou localhost",
        body: "O navegador bloqueia o acesso MIDI fora de https:// ou http://localhost. Abra o app por um endereço seguro para conectar a bateria eletrônica.",
        banner: "MIDI só funciona em https:// ou http://localhost.",
        note: TOUCH_SHEET_NOTE,
        copyLabel: COPY_LABEL,
        copiedLabel: COPIED_LABEL,
      };
  }
}

import { translate } from "../i18n/runtime";
import { useState } from "react";
import { bindingLabel, type BindingBook } from "../input/bindings";
import type { MidiDevice } from "../input/InputHub";
import { STICKER_PALETTE, type PieceColors } from "../pieces/colors";
import { PIECE_ORDER, PIECES } from "../pieces/mapping";
import type { PieceId } from "../types/score";
import { Modal } from "./Modal";

export function MappingDialog({
  devices,
  selectedId,
  learnPiece,
  book,
  colors,
  onSelect,
  onArm,
  onRemove,
  onColor,
  onResetColors,
  onResetMap,
  onClose,
}: {
  devices: MidiDevice[];
  selectedId: string;
  learnPiece: PieceId | null;
  book: BindingBook;
  colors: PieceColors;
  onSelect: (id: string) => void;
  onArm: (piece: PieceId | null) => void;
  onRemove: (piece: PieceId, index: number) => void;
  onColor: (piece: PieceId, hex: string) => void;
  onResetColors: () => void;
  onResetMap: () => void;
  onClose: () => void;
}) {
  const [colorFor, setColorFor] = useState<PieceId | null>(null);
  return (
    <Modal title={translate("dispositivo")} onClose={onClose}>
      <div className="map-screen" data-screen="mapping">
        <p>{translate("conecte_o_modulo")}</p>
        <p>{translate("aperte_mapear_e_depois_bata_no_pad_ou_pressione_um_botao")}</p>
        <label className="midi-device">
          {translate("dispositivo_midi_externo")}
          <select aria-label={translate("dispositivo_midi_externo")} value={selectedId} onChange={(event) => onSelect(event.target.value)}>
            <option value="">{translate("sem_dispositivo")}</option>
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.name}
              </option>
            ))}
          </select>
        </label>
        <ul className="map-list">
          {PIECE_ORDER.map((id) => {
            const piece = PIECES[id];
            const learning = learnPiece === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  className="color-dot"
                  style={{ background: colors[id] }}
                  aria-label={translate("cor_de", { v0: piece.label })}
                  onClick={() => setColorFor((current) => (current === id ? null : id))}
                />
                {colorFor === id ? (
                  <div className="color-pop" role="dialog" aria-label={translate("escolher_cor_de", { v0: piece.label })}>
                    {STICKER_PALETTE.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className="sticker"
                        style={{ background: hex }}
                        aria-label={hex}
                        onClick={() => {
                          onColor(id, hex);
                          setColorFor(null);
                        }}
                      />
                    ))}
                  </div>
                ) : null}
                <span className="pad-name">{piece.label}</span>
                <span className="bind-chips">
                  {book[id].map((binding, index) => (
                    <button key={`${bindingLabel(binding)}-${index}`} type="button" className="chip" onClick={() => onRemove(id, index)}>
                      {bindingLabel(binding)} ×
                    </button>
                  ))}
                </span>
                <button type="button" className={`btn tiny${learning ? " active-mode" : ""}`} onClick={() => onArm(learning ? null : id)}>
                  {learning ? translate("aguardando_2") : translate("mapear")}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="who-actions">
          <button type="button" className="btn" onClick={onResetColors}>{translate("restaurar_cores")}</button>
          <button type="button" className="btn" onClick={onResetMap}>{translate("restaurar_mapeamento")}</button>
        </div>
      </div>
    </Modal>
  );
}

import { translate } from "../i18n/runtime";
import type { VisualMode } from "../types/score";
import { FiveLineStaffIcon, FlatHighwayIcon, PerspectiveHighwayIcon } from "./toolIcons";

const VIEW_MODES: {
  id: VisualMode;
  label: string;
  Icon: typeof PerspectiveHighwayIcon;
}[] = [
  { id: "rockband", get label() { return translate("vista_3d"); }, Icon: PerspectiveHighwayIcon },
  { id: "melodics", get label() { return translate("vista_2d"); }, Icon: FlatHighwayIcon },
  { id: "staff", get label() { return translate("so_partitura"); }, Icon: FiveLineStaffIcon },
];

export function ViewModeSwitch({ mode, onMode }: { mode: VisualMode; onMode: (mode: VisualMode) => void }) {
  return (
    <div className="view-switch" role="group" aria-label={translate("modo_visual")} data-screen="view-mode">
      {VIEW_MODES.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={mode === id}
          aria-label={label}
          title={label}
          onClick={() => onMode(id)}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}

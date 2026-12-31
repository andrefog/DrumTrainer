import { translate } from "../../i18n/runtime";
import type { RegionId } from "../../region/region";
import { isHalloween } from "../calendar";

export const halloween = {
  id: "halloween" as const,
  get label() { return translate("halloween"); },
  activeOn(date: Date, region: RegionId) {
    void region;
    return isHalloween(date);
  },
  load: () => import("../decor/halloween"),
};

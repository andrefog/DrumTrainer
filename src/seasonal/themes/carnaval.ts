import { translate } from "../../i18n/runtime";
import type { RegionId } from "../../region/region";
import { isCarnaval } from "../calendar";

export const carnaval = {
  id: "carnaval" as const,
  get label() { return translate("carnaval"); },
  activeOn(date: Date, region: RegionId) {
    void region;
    return isCarnaval(date);
  },
  load: () => import("../decor/carnaval"),
};

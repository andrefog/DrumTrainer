import { translate } from "../../i18n/runtime";
import type { RegionId } from "../../region/region";
import { isNatal } from "../calendar";

export const natal = {
  id: "natal" as const,
  get label() { return translate("natal"); },
  activeOn(date: Date, region: RegionId) {
    void region;
    return isNatal(date);
  },
  load: () => import("../decor/natal"),
};

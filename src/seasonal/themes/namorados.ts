import { translate } from "../../i18n/runtime";
import type { RegionId } from "../../region/region";
import { isNamorados } from "../calendar";

export const namorados = {
  id: "namorados" as const,
  get label() { return translate("dia_dos_namorados"); },
  activeOn: (date: Date, region: RegionId) => isNamorados(date, region),
  load: () => import("../decor/namorados"),
};

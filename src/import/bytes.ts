import { translate } from "../i18n/runtime";
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = translate("importerror");
  }
}

export type NamedBytes = {
  name: string;
  path?: string;
  data: Uint8Array;
};

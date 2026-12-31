import { translate } from "../i18n/runtime";
import { formatBuildStamp } from "../buildInfo";
import "./buildStamp.css";

export function BuildStamp() {
  return (
    <span className="build-stamp" data-build-stamp title={translate("versao_e_commit_em_execucao_neste_aparelho")}>
      {formatBuildStamp()}
    </span>
  );
}

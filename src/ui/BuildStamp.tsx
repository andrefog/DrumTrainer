import { formatBuildStamp } from "../buildInfo";
import "./buildStamp.css";

export function BuildStamp() {
  return (
    <span className="build-stamp" data-build-stamp title="Versão e commit em execução neste aparelho">
      {formatBuildStamp()}
    </span>
  );
}

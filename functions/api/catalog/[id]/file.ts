import { handleCatalogFile } from "../../../../src/catalog/handlers";
import type { CatalogEnv } from "../../../../src/catalog/types";

export function onRequestGet(context: {
  request: Request;
  env: CatalogEnv;
  params: { id: string };
}): Promise<Response> {
  return handleCatalogFile(context.request, context.env, context.params.id);
}

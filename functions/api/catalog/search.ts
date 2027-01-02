import { handleCatalogSearch } from "../../../src/catalog/handlers";
import type { CatalogEnv } from "../../../src/catalog/types";

export function onRequestGet(context: { request: Request; env: CatalogEnv }): Promise<Response> {
  return handleCatalogSearch(context.request, context.env);
}

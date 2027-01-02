import { handleCreateRequest } from "../../src/catalog/handlers";
import type { CatalogEnv } from "../../src/catalog/types";

export function onRequestPost(context: { request: Request; env: CatalogEnv }): Promise<Response> {
  return handleCreateRequest(context.request, context.env);
}

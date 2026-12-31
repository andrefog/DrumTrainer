import { handleAdminListRequests } from "../../../src/catalog/handlers";
import type { CatalogEnv } from "../../../src/catalog/types";

export function onRequestGet(context: { request: Request; env: CatalogEnv }): Promise<Response> {
  return handleAdminListRequests(context.request, context.env);
}

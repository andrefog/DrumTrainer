import { handleRequestStatus } from "../../../src/catalog/handlers";
import type { CatalogEnv } from "../../../src/catalog/types";

export function onRequestGet(context: { request: Request; env: CatalogEnv }): Promise<Response> {
  return handleRequestStatus(context.request, context.env);
}

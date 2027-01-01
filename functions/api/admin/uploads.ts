import { handleAdminStartUpload } from "../../../src/catalog/handlers";
import type { CatalogEnv } from "../../../src/catalog/types";

export function onRequestPost(context: { request: Request; env: CatalogEnv }): Promise<Response> {
  return handleAdminStartUpload(context.request, context.env);
}

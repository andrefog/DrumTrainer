import { handleAdminCompleteUpload } from "../../../../../src/catalog/handlers";
import type { CatalogEnv } from "../../../../../src/catalog/types";

export function onRequestPost(context: {
  request: Request;
  env: CatalogEnv;
  params: { id: string };
}): Promise<Response> {
  return handleAdminCompleteUpload(context.request, context.env, context.params.id);
}

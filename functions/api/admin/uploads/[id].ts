import { handleAdminUploadPart } from "../../../../src/catalog/handlers";
import type { CatalogEnv } from "../../../../src/catalog/types";

export function onRequestPut(context: {
  request: Request;
  env: CatalogEnv;
  params: { id: string };
}): Promise<Response> {
  return handleAdminUploadPart(context.request, context.env, context.params.id);
}

import { handleArtworkProxy } from "../../src/catalog/artwork";

export function onRequestGet(context: { request: Request }): Promise<Response> {
  return handleArtworkProxy(context.request);
}

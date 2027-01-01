import { handleMusicLookup } from "../../src/catalog/handlers";

export function onRequestGet(context: { request: Request }): Promise<Response> {
  return handleMusicLookup(context.request);
}

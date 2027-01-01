import {
  handleAdminCompleteUpload,
  handleAdminListRequests,
  handleAdminStartUpload,
  handleAdminUploadChart,
  handleAdminUploadPart,
  handleCatalogFile,
  handleCatalogSearch,
  handleCreateRequest,
  handleMusicLookup,
  handleRequestStatus,
} from "./handlers";
import { handleArtworkProxy } from "./artwork";
import type { CatalogEnv } from "./types";

export async function dispatchCatalogRequest(request: Request, env: CatalogEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/api/catalog/search" && request.method === "GET") return handleCatalogSearch(request, env);
  const fileMatch = /^\/api\/catalog\/([^/]+)\/file$/.exec(path);
  if (fileMatch && request.method === "GET") return handleCatalogFile(request, env, fileMatch[1]);
  if (path === "/api/music-lookup" && request.method === "GET") return handleMusicLookup(request);
  if (path === "/api/artwork" && request.method === "GET") return handleArtworkProxy(request);
  if (path === "/api/requests" && request.method === "POST") return handleCreateRequest(request, env);
  if (path === "/api/requests/status" && request.method === "GET") return handleRequestStatus(request, env);
  if (path === "/api/admin/requests" && request.method === "GET") return handleAdminListRequests(request, env);
  if (path === "/api/admin/charts" && request.method === "POST") return handleAdminUploadChart(request, env);
  if (path === "/api/admin/uploads" && request.method === "POST") return handleAdminStartUpload(request, env);
  const partMatch = /^\/api\/admin\/uploads\/([^/]+)$/.exec(path);
  if (partMatch && request.method === "PUT") return handleAdminUploadPart(request, env, partMatch[1]);
  const completeMatch = /^\/api\/admin\/uploads\/([^/]+)\/complete$/.exec(path);
  if (completeMatch && request.method === "POST") return handleAdminCompleteUpload(request, env, completeMatch[1]);
  return Response.json({ error: "not_found" }, { status: 404 });
}

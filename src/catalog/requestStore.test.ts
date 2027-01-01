import { describe, expect, it } from "vitest";
import {
  detectFulfilledNotifications,
  markRequestNotified,
  pendingNotificationIds,
  readLocalRequests,
  rememberLocalRequest,
  REQUEST_STORAGE_KEY,
  type RequestStorage,
} from "./requestStore";
import type { RequestStatusHit } from "./types";

function memoryStorage(initial: Record<string, string> = {}): RequestStorage {
  const data = { ...initial };
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe("local request notifications", () => {
  it("detects fulfilled requests once and stays quiet after dismiss", () => {
    const storage = memoryStorage();
    rememberLocalRequest(
      {
        externalTrackId: "itunes:42",
        title: "Song",
        artist: "Artist",
        coverUrl: "https://example.com/a.jpg",
      },
      storage,
    );
    const local = readLocalRequests(storage);
    expect(pendingNotificationIds(local)).toEqual(["itunes:42"]);
    const statuses: RequestStatusHit[] = [
      {
        externalTrackId: "itunes:42",
        status: "fulfilled",
        request: null,
        chart: {
          id: "11111111-1111-4111-8111-111111111111",
          title: "Song",
          artist: "Artist",
          album: null,
          coverUrl: null,
          bpm: null,
          difficulties: null,
          fileFormat: "sng",
          externalTrackId: "itunes:42",
          createdAt: "2026-12-31T00:00:00.000Z",
        },
      },
    ];
    expect(detectFulfilledNotifications(local, statuses)).toHaveLength(1);
    markRequestNotified("itunes:42", storage);
    expect(detectFulfilledNotifications(readLocalRequests(storage), statuses)).toEqual([]);
    expect(storage.getItem(REQUEST_STORAGE_KEY)).toContain('"notified":true');
  });
});

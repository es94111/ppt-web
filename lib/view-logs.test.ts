import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/s/[token]/view/[id]/route";
import { createShareAccessToken, shareAccessCookieName } from "./share-links";

const { findDeck, findShareLink, createViewLog } = vi.hoisted(() => ({
  findDeck: vi.fn(),
  findShareLink: vi.fn(),
  createViewLog: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: {
    deck: { findUnique: findDeck },
    shareLink: { findUnique: findShareLink },
    viewLog: { create: createViewLog },
  },
}));
vi.mock("@/lib/http", () => ({
  requireUser: vi.fn().mockResolvedValue(null),
  getClientIp: vi.fn().mockReturnValue("203.0.113.5"),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn().mockResolvedValue({ allowed: true }) }));

afterEach(() => vi.unstubAllEnvs());

it("records the deck and link for a password-unlocked share playback", async () => {
  vi.stubEnv("AUTH_SECRET", "test-secret-with-at-least-thirty-two-characters");
  const id = "fixture-deck";
  const token = "fixture-share";
  const passwordHash = "fixture-password-digest";
  findDeck.mockResolvedValue({ visibility: "PRIVATE", status: "READY", collaborators: [] });
  findShareLink.mockResolvedValue({ id: "fixture-link", token, deckId: id, passwordHash, expiresAt: null, revokedAt: null });
  const unlock = createShareAccessToken(token, passwordHash);
  const request = new NextRequest(`https://example.test/s/${token}/view/${id}`, {
    method: "POST",
    headers: { cookie: `${shareAccessCookieName(token)}=${unlock}`, "content-type": "application/json" },
    body: JSON.stringify({ slideOrder: 1 }),
  });

  const response = await POST(request, { params: Promise.resolve({ token, id }) });

  expect(response.status).toBe(201);
  expect(findShareLink).toHaveBeenCalledWith({ where: { token } });
  expect(createViewLog).toHaveBeenCalledWith({ data: expect.objectContaining({ deckId: id, shareLinkId: "fixture-link", slideOrder: 1 }) });
});

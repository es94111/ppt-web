import NextAuth from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "./auth";

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("next-auth", () => ({ default: vi.fn(() => ({})) }));
vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique } } }));

describe("session authorization", () => {
  const config = vi.mocked(NextAuth).mock.lastCall?.[0];
  const jwt = typeof config === "object" ? config.callbacks?.jwt : undefined;
  if (!jwt) throw new Error("Expected a JWT callback");

  const token = { id: "test-user", sub: "test-user", role: "ADMIN" as const, isActive: true };
  // Auth.js only supplies `user` on sign-in; an existing session supplies the token.
  const readSession = () => jwt({ token, user: undefined as never });

  beforeEach(() => findUnique.mockReset());

  it("uses the current account role when an existing session is read", async () => {
    findUnique.mockResolvedValue({ role: "USER", isActive: true });
    await expect(readSession()).resolves.toMatchObject({ id: "test-user", role: "USER", isActive: true });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: "test-user" },
      select: { role: true, isActive: true },
    });
  });

  it("ends existing sessions when their account is inactive or deleted", async () => {
    findUnique.mockResolvedValueOnce({ role: "ADMIN", isActive: false }).mockResolvedValueOnce(null);
    await expect(readSession()).resolves.toBeNull();
    await expect(readSession()).resolves.toBeNull();
  });
});

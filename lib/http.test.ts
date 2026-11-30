import { beforeAll,describe,expect,it } from "vitest";
import { createDeckAccessToken,extractClientIp,verifyDeckAccessToken } from "./security";
import { createShareAccessToken, verifyShareAccessToken } from "./share-links";

beforeAll(()=>{process.env.AUTH_SECRET="test-secret-with-at-least-thirty-two-characters"});
describe("deck access token", () => {
  const initialHash = "fixture-initial-digest";
  const rotatedHash = "fixture-rotated-digest";

  it("is scoped and tamper resistant", () => {
    const token = createDeckAccessToken("deck-a", initialHash, 60);
    expect(verifyDeckAccessToken("deck-a", initialHash, token)).toBe(true);
    expect(verifyDeckAccessToken("deck-b", initialHash, token)).toBe(false);
    expect(verifyDeckAccessToken("deck-a", initialHash, `${token}x`)).toBe(false);
    expect(verifyDeckAccessToken("deck-a", initialHash, `${token}.extra`)).toBe(false);
  });

  it("requires an unlock for the current deck password", () => {
    const initialToken = createDeckAccessToken("deck-a", initialHash);
    const currentToken = createDeckAccessToken("deck-a", rotatedHash);
    expect(verifyDeckAccessToken("deck-a", rotatedHash, initialToken)).toBe(false);
    expect(verifyDeckAccessToken("deck-a", rotatedHash, currentToken)).toBe(true);
  });

  it("requires an unlock for the current share-link password", () => {
    const initialToken = createShareAccessToken("share-a", initialHash);
    const currentToken = createShareAccessToken("share-a", rotatedHash);
    expect(verifyShareAccessToken("share-a", rotatedHash, initialToken)).toBe(false);
    expect(verifyShareAccessToken("share-a", rotatedHash, currentToken)).toBe(true);
  });
});
describe("extractClientIp",()=>{it("uses the address before trusted proxies",()=>{const headers=new Headers({"x-forwarded-for":"203.0.113.8, 10.0.0.1"});expect(extractClientIp(headers,1)).toBe("203.0.113.8")})});

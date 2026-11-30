import { createHmac,timingSafeEqual } from "node:crypto";

export function extractClientIp(headers:Headers,trustedProxyCount=1){const forwarded=headers.get("x-forwarded-for")?.split(",").map(v=>v.trim()).filter(Boolean)??[];const trusted=Math.max(0,trustedProxyCount);return forwarded.length?(forwarded[Math.max(0,forwarded.length-trusted-1)]??forwarded[0]):headers.get("x-real-ip")??"unknown"}
function signDeckAccess(deckId: string, passwordHash: string, expires: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required");
  return createHmac("sha256", secret).update(JSON.stringify([deckId, passwordHash, expires])).digest("base64url");
}

export function createDeckAccessToken(deckId: string, passwordHash: string, maxAgeSeconds = 7200) {
  const expires = String(Date.now() + maxAgeSeconds * 1000);
  return `${expires}.${signDeckAccess(deckId, passwordHash, expires)}`;
}

export function verifyDeckAccessToken(deckId: string, passwordHash: string, token?: string) {
  if(!token)return false;
  const parts=token.split(".");
  if(parts.length!==2)return false;
  const[expires,signature]=parts;
  const expiresAt=Number(expires);
  if(!expires||!signature||!Number.isFinite(expiresAt)||expiresAt<Date.now())return false;
  const expected = signDeckAccess(deckId, passwordHash, expires);
  const actualBytes=Buffer.from(signature);
  const expectedBytes=Buffer.from(expected);
  return actualBytes.length===expectedBytes.length&&timingSafeEqual(actualBytes,expectedBytes)
}

import { createHmac, timingSafeEqual } from "node:crypto";

function sign(data: string, secret: string) {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

/** 把数据签名后放进 Cookie。内容可被读到，不能放密码之类的机密。 */
export function seal(payload: object, secret: string, ttlSeconds: number) {
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }),
  ).toString("base64url");
  return `${data}.${sign(data, secret)}`;
}

export function unseal<T>(value: string | undefined, secret: string): T | null {
  if (!value) {
    return null;
  }
  const [data, signature] = value.split(".");
  if (!data || !signature) {
    return null;
  }
  const expected = Buffer.from(sign(data, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T & { exp?: number };
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

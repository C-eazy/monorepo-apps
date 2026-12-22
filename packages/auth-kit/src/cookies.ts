export type CookieOptions = {
  maxAgeSeconds: number;
  secure: boolean;
};

export function readCookie(header: string | undefined, name: string) {
  if (!header) {
    return undefined;
  }
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return undefined;
}

export function cookieHeader(name: string, value: string, options: CookieOptions) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${options.maxAgeSeconds}`,
  ];
  if (options.secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function clearCookieHeader(name: string, secure: boolean) {
  return cookieHeader(name, "", { maxAgeSeconds: 0, secure });
}

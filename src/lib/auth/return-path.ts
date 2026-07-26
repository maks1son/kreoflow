export function safeReturnPath(value: string | null | undefined, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}

export function absoluteAuthReturnUrl(
  origin: string,
  loginPath: string,
  returnTo: string,
) {
  const basePath = loginPath.replace(/\/login\/?$/, "").replace(/\/$/, "");
  return new URL(`${basePath}${safeReturnPath(returnTo)}`, origin).toString();
}

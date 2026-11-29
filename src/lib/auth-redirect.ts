// Where to send someone after they sign in. Only same-site paths are allowed,
// so a link can never bounce a person to another website.
const AFTER_AUTH_KEY = "sotto-voce.after-auth";
export const DEFAULT_AFTER_AUTH = "/app";

export function safeRedirect(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return DEFAULT_AFTER_AUTH;
  if (value.startsWith("//") || /[\\\x00-\x20]/.test(value)) return DEFAULT_AFTER_AUTH;
  try {
    const url = new URL(value, "https://sotto-voce.invalid");
    if (url.origin !== "https://sotto-voce.invalid") return DEFAULT_AFTER_AUTH;
    if (url.pathname.startsWith("/auth") || url.pathname.startsWith("/reset-password")) return DEFAULT_AFTER_AUTH;
    // URL normalization can turn dot segments into a protocol-relative path.
    if (url.pathname.startsWith("//")) return DEFAULT_AFTER_AUTH;
    return url.pathname + url.search + url.hash;
  } catch {
    return DEFAULT_AFTER_AUTH;
  }
}

/** Remembers the destination across a full-page sign-in redirect (e.g. Google). Call from event handlers only. */
export function rememberAfterAuth(path: string) {
  try {
    window.sessionStorage.setItem(AFTER_AUTH_KEY, safeRedirect(path));
  } catch {
    // storage blocked — they'll land on the home page instead
  }
}

/** Returns and forgets the remembered destination. Call from effects only. */
export function takeAfterAuth(): string | null {
  try {
    const value = window.sessionStorage.getItem(AFTER_AUTH_KEY);
    window.sessionStorage.removeItem(AFTER_AUTH_KEY);
    return value ? safeRedirect(value) : null;
  } catch {
    return null;
  }
}

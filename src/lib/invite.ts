// The invite a visitor opened before signing in, kept so sign-in can bring them back to it.
const KEY = "bingo-2027:convite";
const TOKEN = /^[0-9a-f]{64}$/;

export function isInviteToken(value: string): boolean {
  return TOKEN.test(value);
}

export function rememberInvite(token: string): void {
  try {
    window.localStorage.setItem(KEY, token);
  } catch {
    // storage unavailable: the visitor reopens the link after signing in
  }
}

export function forgetInvite(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // nothing to forget
  }
}

export function pendingInvite(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const token = window.localStorage.getItem(KEY);
    return token && TOKEN.test(token) ? token : null;
  } catch {
    return null;
  }
}

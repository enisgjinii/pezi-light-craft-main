/**
 * Lightweight admin gate — no database, no server session.
 *
 * Set VITE_ADMIN_PIN in .env.local to require a PIN before /admin loads.
 * When unset, the dashboard is open (handy for local development).
 *
 * The PIN lives in the client bundle, so this keeps casual visitors out rather
 * than stopping a determined attacker. For stronger protection you'd need a
 * server-side check.
 */
const SESSION_KEY = "pezi-admin-unlocked";

export function adminPinRequired(): boolean {
  const pin = import.meta.env["VITE_ADMIN_PIN"];
  return typeof pin === "string" && pin.length > 0;
}

export function isAdminUnlocked(): boolean {
  if (typeof window === "undefined") return !adminPinRequired();
  if (!adminPinRequired()) return true;
  return window.sessionStorage.getItem(SESSION_KEY) === "1";
}

export function unlockAdmin(pin: string): boolean {
  const expected = import.meta.env["VITE_ADMIN_PIN"] ?? "";
  if (!expected || pin !== expected) return false;
  window.sessionStorage.setItem(SESSION_KEY, "1");
  return true;
}

export function lockAdmin(): void {
  window.sessionStorage.removeItem(SESSION_KEY);
}

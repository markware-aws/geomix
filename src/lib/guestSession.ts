const GUEST_SESSION_KEY = "geomix_guest_session_id";
const GUEST_NAME_KEY = "geomix_guest_display_name";

export function getGuestSessionId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(GUEST_SESSION_KEY);
}

export function setGuestSessionId(id: string): void {
  localStorage.setItem(GUEST_SESSION_KEY, id);
}

export function getStoredDisplayName(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(GUEST_NAME_KEY) ?? "";
}

export function setStoredDisplayName(name: string): void {
  localStorage.setItem(GUEST_NAME_KEY, name);
}

export type ShareState = {
  token: string;
  secret: string;
  /** Scadenza della condivisione attiva (ISO), oppure null quando è spenta. */
  expiresAt: string | null;
};

const KEY = "moodtask.share.v1";

function randomString(bytes: number): string {
  const array = new Uint8Array(bytes);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function loadShareState(): ShareState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ShareState;
    if (!parsed.token || !parsed.secret) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveShareState(state: ShareState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(state));
}

export function createShareState(): ShareState {
  return { token: randomString(12), secret: randomString(24), expiresAt: null };
}

export function shareUrl(token: string): string {
  if (typeof window === "undefined") return `/v/${token}`;
  return `${window.location.origin}/v/${token}`;
}

/** Conto alla rovescia: "13g 23:59:59" quando mancano giorni, altrimenti HH:MM:SS. */
export function formatCountdown(msLeft: number): string {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => `${value}`.padStart(2, "0");
  const clock = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return days > 0 ? `${days}g ${clock}` : clock;
}

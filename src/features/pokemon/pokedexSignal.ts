/** Stato del segnale luminoso del Pokédex fra pagina giorno e Collezione. */
export const PKMN_POKEDEX_SEEN_KEY = "pkmn_pokedex_powered_once";
export const PKMN_POKEDEX_ALERT_KEY = "pkmn_pokedex_alert";
export const PKMN_POKEDEX_CLOSED_KEY = "pkmn_pokedex_just_closed";

/**
 * Onda quadra dell'accensione (ms), ricavata dal riferimento: si parte da spento
 * e si alternano spento/acceso; dopo l'ultimo segmento resta acceso.
 */
export const POWER_ON_WAVE = [
  40, 60, 40, 60, 40, 60, 40, 60, 100, 160, 60, 600, 20, 40, 40, 40, 40,
];

/** Lampeggio dopo una ricompensa: 1 s spento, 0,3 s acceso. */
export const ALERT_OFF_MS = 1000;
export const ALERT_ON_MS = 300;

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return typeof window === "undefined" ? fallback : fn();
  } catch {
    return fallback;
  }
}

export function takeFlag(storage: "local" | "session", key: string): boolean {
  return safe(() => {
    const s = storage === "local" ? window.localStorage : window.sessionStorage;
    const had = s.getItem(key) === "1";
    if (had) s.removeItem(key);
    return had;
  }, false);
}

export function readFlag(key: string): boolean {
  return safe(() => window.localStorage.getItem(key) === "1", false);
}

export function setFlag(storage: "local" | "session", key: string, on: boolean): void {
  safe(() => {
    const s = storage === "local" ? window.localStorage : window.sessionStorage;
    if (on) s.setItem(key, "1");
    else s.removeItem(key);
  }, undefined);
}

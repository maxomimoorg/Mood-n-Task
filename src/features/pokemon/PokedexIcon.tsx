import { useEffect, useState } from "react";
import { ALERT_OFF_MS, ALERT_ON_MS, POWER_ON_WAVE } from "./pokedexSignal";

export type PokedexIconMode = "on" | "off" | "power-on" | "power-off" | "alert";

/** Icona bistabile del Pokédex con sfarfallio a onda quadra. */
export function PokedexIcon({ mode, className }: { mode: PokedexIconMode; className?: string }) {
  const initial = mode === "on" || mode === "power-off";
  const [lit, setLit] = useState(initial);

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timers: number[] = [];
    let cancelled = false;
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(() => !cancelled && fn(), ms));

    const wave = (startLit: boolean, done?: () => void) => {
      // Ogni segmento inverte lo stato; un numero dispari di segmenti finisce sullo stato opposto.
      let state = startLit;
      setLit(state);
      let t = 0;
      for (const d of POWER_ON_WAVE) {
        t += d;
        state = !state;
        const s = state;
        at(t, () => setLit(s));
      }
      at(t, () => {
        setLit(!startLit);
        done?.();
      });
    };

    const blink = () => {
      setLit(false);
      at(ALERT_OFF_MS, () => {
        setLit(true);
        at(ALERT_ON_MS, blink);
      });
    };

    if (mode === "on" || mode === "off") setLit(mode === "on");
    else if (reduced) setLit(mode !== "power-off");
    else if (mode === "power-on") wave(false);
    else if (mode === "power-off") wave(true);
    else wave(false, () => at(ALERT_ON_MS, blink));

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [mode]);

  return (
    <span className={`relative inline-block ${className ?? ""}`} data-lit={lit ? "on" : "off"}>
      {/* Entrambi i frame restano montati: il cambio è istantaneo, senza ricaricare l'immagine. */}
      {(["off", "on"] as const).map((frame) => (
        <img
          key={frame}
          src={`/pokedex-frame-${frame}.png`}
          alt=""
          width={32}
          height={32}
          className={`absolute inset-0 h-full w-full ${(frame === "on") === lit ? "" : "invisible"}`}
          style={{ imageRendering: "pixelated" }}
        />
      ))}
    </span>
  );
}

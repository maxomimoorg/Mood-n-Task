import { useEffect } from "react";
import { CachedAssetImage } from "./CachedAssetImage";
import {
  ballImageUrl,
  ballName,
  itemImageUrl,
  pokemonImageUrl,
  readBallEntries,
  readItemEntries,
  readPokemonEntries,
} from "./catalog";
import { REGIONS } from "./catalogInfo";
import { romanGeneration } from "./CartridgeSlot";
import { rarityStyle, stageLabel, typeStyle } from "./labels";
import { pokemonGeneration } from "./progression";
import { scheduleChanceRefresh } from "./chances";
import type { PokemonReward } from "./collection";
import { BADGES } from "./badges";

export const CAPTURE_NOTICE_DURATION = 5000;

/** Notifica "Poké-Capsule": capsula centrata con bordo di rarità, con sprite centrato sporgente sopra. */
export function CaptureNotification({ reward, onClose, duration = CAPTURE_NOTICE_DURATION }: { reward: PokemonReward; onClose: () => void; duration?: number }) {
  useEffect(() => {
    // Le probabilità cambiano dopo ogni ottenimento: ricalcolo in background.
    scheduleChanceRefresh();
    const timer = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timer);
  }, [onClose, reward, duration]);

  const storage = window.localStorage;
  const pokemon = reward.kind === "pokemon" ? readPokemonEntries(storage).find((e) => e.id === reward.id) ?? null : null;
  const other = reward.kind === "ball"
    ? readBallEntries(storage).find((e) => e.id === reward.id)
    : reward.kind === "item" ? readItemEntries(storage).find((e) => e.id === reward.id) : undefined;
  const rarity = rarityStyle((pokemon ?? other)?.rarityTier ?? "common");
  const src = reward.kind === "pokemon" ? pokemonImageUrl(reward) : reward.kind === "ball" ? ballImageUrl(reward) : itemImageUrl(reward);
  const generation = pokemon ? pokemonGeneration(pokemon) : null;
  const region = generation ? REGIONS.find((r) => r.generation === generation) : undefined;
  const category = reward.kind === "ball"
    ? "Sfera"
    : other && "category" in other && other.category ? other.category : "Strumento";

  const ballsLine = `Sfere consumate: ${reward.ballsUsed && reward.ballsUsed.length > 0 ? reward.ballsUsed.map((id) => ballName(id)).join(", ") : "nessuna"}`;
  const badge = reward.badgeId ? BADGES.find((entry) => entry.id === reward.badgeId) : null;

  return (
    <div className="pkmn-capture" role="status" aria-live="polite">
      <button
        type="button"
        onClick={onClose}
        aria-label="Chiudi notifica ricompensa"
        className="pointer-events-auto fixed bottom-6 left-1/2 flex w-[92vw] max-w-md -translate-x-1/2 flex-col items-center text-center text-white"
      >
        <span className={`relative z-10 -mb-8 flex items-center justify-center rounded-full bg-zinc-950/70 backdrop-blur-md ${pokemon ? "h-24 w-24" : "h-16 w-16"}`}>
          <CachedAssetImage src={src} alt="" className={pokemon ? "h-24 w-24" : "h-12 w-12"} />
        </span>
        <span
          className="block w-full rounded-3xl border-2 bg-zinc-950/90 px-4 pb-2 pt-9 backdrop-blur-md"
          style={{ borderColor: rarity.background }}
        >
          {pokemon ? (
            <>
              <span className="flex flex-wrap items-center justify-center gap-x-2 text-base font-semibold">
                <span className="truncate">{reward.name} #{String(pokemon.dexNumber).padStart(3, "0")}</span>
                <span className="text-amber-300">+{reward.xp} XP</span>
              </span>
              <span className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 text-xs">
                {pokemon.types.map((type) => {
                  const style = typeStyle(type);
                  return (
                    <span key={type} className="rounded-full px-1.5 text-[11px] font-medium" style={{ backgroundColor: style.background, color: style.color }}>
                      {style.label}
                    </span>
                  );
                })}
                {generation ? <span className="text-zinc-300">Gen {romanGeneration(generation)}{region ? ` · ${region.nameIt}` : ""}</span> : null}
                <span className="text-zinc-300">{stageLabel(pokemon)}</span>
                {reward.lineCompleted ? <span className="text-emerald-300">Linea evolutiva completata ✔</span> : null}
              </span>
              <span className="mt-0.5 block truncate text-xs text-zinc-400">{ballsLine}</span>
              {reward.sealBag ? <span className="block text-xs text-amber-300">Sacchetto ottenuto</span> : null}
            </>
          ) : (
            <span className="flex items-center justify-center gap-2 text-sm">
              <span className="truncate font-semibold">{reward.name}</span>
              <span className="text-zinc-400">{badge ? `Medaglia · ${badge.leader.split(" · ")[0]}` : category}</span>
              <span className="shrink-0 font-semibold text-amber-300">{badge ? "+1 Sacchetto" : `+${reward.xp} XP`}</span>
            </span>
          )}
        </span>
      </button>
    </div>
  );
}

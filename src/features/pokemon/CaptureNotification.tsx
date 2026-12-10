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

export const CAPTURE_NOTICE_DURATION = 3500;

/** Notifica "Poké-Capsule": cerchio con sprite a sinistra, capsula informativa a destra. */
export function CaptureNotification({ reward, onClose }: { reward: PokemonReward; onClose: () => void }) {
  useEffect(() => {
    // Le probabilità cambiano dopo ogni ottenimento: ricalcolo in background.
    scheduleChanceRefresh();
    const timer = window.setTimeout(onClose, CAPTURE_NOTICE_DURATION);
    return () => window.clearTimeout(timer);
  }, [onClose, reward]);

  const storage = window.localStorage;
  const pokemon = reward.kind === "pokemon" ? readPokemonEntries(storage).find((e) => e.id === reward.id) ?? null : null;
  const other = reward.kind === "ball"
    ? readBallEntries(storage).find((e) => e.id === reward.id)
    : reward.kind === "item" ? readItemEntries(storage).find((e) => e.id === reward.id) : undefined;
  const rarity = rarityStyle((pokemon ?? other)?.rarityTier ?? "common");
  const firstType = pokemon?.types[0];
  const border = firstType ? typeStyle(firstType).background : rarity.background;
  const src = reward.kind === "pokemon" ? pokemonImageUrl(reward) : reward.kind === "ball" ? ballImageUrl(reward) : itemImageUrl(reward);
  const generation = pokemon ? pokemonGeneration(pokemon) : null;
  const region = generation ? REGIONS.find((r) => r.generation === generation) : undefined;
  const category = reward.kind === "ball"
    ? "Sfera"
    : other && "category" in other && other.category ? other.category : "Strumento";

  return (
    <div className="pkmn-capture" role="status" aria-live="polite">
      <button
        type="button"
        onClick={onClose}
        aria-label="Chiudi notifica ricompensa"
        className="pointer-events-auto absolute left-1/2 top-4 flex w-[min(440px,calc(100%-24px))] -translate-x-1/2 items-center gap-2 text-left text-white"
      >
        <span
          className={`flex shrink-0 items-center justify-center rounded-full border-2 bg-zinc-950/90 backdrop-blur-md ${pokemon ? "h-16 w-16" : "h-10 w-10"}`}
          style={{ borderColor: border }}
        >
          <CachedAssetImage src={src} alt="" className={pokemon ? "h-14 w-14" : "h-8 w-8"} />
        </span>
        <span
          className={`min-w-0 flex-1 rounded-3xl border-2 bg-zinc-950/90 backdrop-blur-md ${pokemon ? "px-3 py-1.5" : "px-3 py-1"}`}
          style={{ borderColor: border }}
        >
          {pokemon ? (
            <>
              <span className="flex flex-wrap items-center gap-1 text-sm font-semibold">
                <span className="truncate">{reward.name} #{String(pokemon.dexNumber).padStart(3, "0")}</span>
                {pokemon.types.map((type) => {
                  const style = typeStyle(type);
                  return (
                    <span key={type} className="rounded-full px-1.5 text-[10px] font-medium" style={{ backgroundColor: style.background, color: style.color }}>
                      {style.label}
                    </span>
                  );
                })}
                {generation ? <span className="text-[10px] font-normal text-zinc-300">Gen {romanGeneration(generation)}{region ? ` · ${region.nameIt}` : ""}</span> : null}
              </span>
              <span className="flex flex-wrap items-center gap-x-2 text-xs">
                <span className="font-semibold text-amber-300">+{reward.xp} XP</span>
                <span className="text-zinc-300">{stageLabel(pokemon)}</span>
                {reward.lineCompleted ? <span className="text-emerald-300">Linea evolutiva completata ✔</span> : null}
              </span>
              <span className="block truncate text-[11px] text-zinc-400">
                Sfere consumate: {reward.ballsUsed && reward.ballsUsed.length > 0 ? reward.ballsUsed.map((id) => ballName(id)).join(", ") : "Nessuna"}
              </span>
            </>
          ) : (
            <span className="flex items-center gap-2 text-xs">
              <span className="truncate font-semibold">{reward.name}</span>
              <span className="text-zinc-400">{category}</span>
              <span className="ml-auto shrink-0 font-semibold text-amber-300">+{reward.xp} XP</span>
            </span>
          )}
        </span>
      </button>
    </div>
  );
}

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { CachedAssetImage } from "./CachedAssetImage";
import {
  ballImageUrl,
  itemImageUrl,
  pokemonImageUrl,
  readBallEntries,
  readItemEntries,
  readPokemonEntries,
} from "./catalog";
import { rarityStyle } from "./labels";
import type { PokemonReward } from "./collection";

export const CAPTURE_NOTICE_DURATION = 3500;
export function CaptureNotification({
  reward,
  onClose,
}: {
  reward: PokemonReward;
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, CAPTURE_NOTICE_DURATION);
    return () => window.clearTimeout(timer);
  }, [onClose, reward]);
  const catalog =
    reward.kind === "pokemon"
      ? readPokemonEntries(localStorage)
      : reward.kind === "ball"
        ? readBallEntries(localStorage)
        : readItemEntries(localStorage);
  const rarity = rarityStyle(
    catalog.find((entry) => entry.id === reward.id)?.rarityTier ?? "common",
  );
  const src =
    reward.kind === "pokemon"
      ? pokemonImageUrl(reward)
      : reward.kind === "ball"
        ? ballImageUrl(reward)
        : itemImageUrl(reward);
  return (
    <div className="pkmn-capture" role="status" aria-live="polite">
      <Button
        variant="ghost"
        className="pkmn-capture-banner"
        onClick={onClose}
        aria-label="Chiudi notifica ricompensa"
      >
        <span className="min-w-0 flex-1 whitespace-normal text-left">
          <span className="block font-semibold">
            {reward.name}
            {reward.duplicate ? " (già posseduto)" : ""}
          </span>
          <span
            className="inline-block rounded px-2 py-0.5 text-xs"
            style={{ backgroundColor: rarity.background, color: rarity.color }}
          >
            {rarity.label}
          </span>
        </span>
        <span className="shrink-0 font-semibold">+{reward.xp} XP</span>
      </Button>
      <Button
        variant="ghost"
        className="pkmn-capture-splash"
        onClick={onClose}
        aria-label={`Ricompensa: ${reward.name}, chiudi`}
      >
        <CachedAssetImage src={src} alt={reward.name} className="h-20 w-20" />
      </Button>
    </div>
  );
}

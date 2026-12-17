import type { PokemonEntry } from "./catalog";
/** Etichette italiane e colori per rarità e tipi elementali del modulo Pokémon. */
export interface BadgeStyle {
  label: string;
  background: string;
  color: string;
}

const LIGHT_TEXT = "#ffffff";
const DARK_TEXT = "#1f1f1f";

const RARITY: Record<string, BadgeStyle> = {
  common: { label: "Comune", background: "#9ca3af", color: DARK_TEXT },
  uncommon: { label: "Non comune", background: "#22a55b", color: LIGHT_TEXT },
  rare: { label: "Rara", background: "#2f6fdb", color: LIGHT_TEXT },
  "ultra-rare": { label: "Ultra rara", background: "#8b3fd9", color: LIGHT_TEXT },
  legendary: { label: "Leggendaria", background: "#e0a100", color: DARK_TEXT },
  mythical: { label: "Mitica", background: "#e0368f", color: LIGHT_TEXT },
};

/** Colori ufficiali dei tipi nei giochi Pokémon, con i nomi italiani ufficiali. */
const TYPES: Record<string, BadgeStyle> = {
  normal: { label: "Normale", background: "#A8A77A", color: DARK_TEXT },
  fire: { label: "Fuoco", background: "#EE8130", color: LIGHT_TEXT },
  water: { label: "Acqua", background: "#6390F0", color: LIGHT_TEXT },
  electric: { label: "Elettro", background: "#F7D02C", color: DARK_TEXT },
  grass: { label: "Erba", background: "#7AC74C", color: DARK_TEXT },
  ice: { label: "Ghiaccio", background: "#96D9D6", color: DARK_TEXT },
  fighting: { label: "Lotta", background: "#C22E28", color: LIGHT_TEXT },
  poison: { label: "Veleno", background: "#A33EA1", color: LIGHT_TEXT },
  ground: { label: "Terra", background: "#E2BF65", color: DARK_TEXT },
  flying: { label: "Volante", background: "#A98FF3", color: DARK_TEXT },
  psychic: { label: "Psico", background: "#F95587", color: LIGHT_TEXT },
  bug: { label: "Coleottero", background: "#A6B91A", color: DARK_TEXT },
  rock: { label: "Roccia", background: "#B6A136", color: DARK_TEXT },
  ghost: { label: "Spettro", background: "#735797", color: LIGHT_TEXT },
  dragon: { label: "Drago", background: "#6F35FC", color: LIGHT_TEXT },
  dark: { label: "Buio", background: "#705746", color: LIGHT_TEXT },
  steel: { label: "Acciaio", background: "#B7B7CE", color: DARK_TEXT },
  fairy: { label: "Folletto", background: "#D685AD", color: DARK_TEXT },
};

const FALLBACK = { background: "#6b7280", color: LIGHT_TEXT };

export function rarityStyle(tier: string): BadgeStyle {
  const key = tier.trim().toLowerCase();
  if (key === "mythic") return RARITY["mythical"]!;
  return RARITY[key] ?? { label: tier || "—", ...FALLBACK };
}

export function typeStyle(type: string): BadgeStyle {
  return TYPES[type.trim().toLowerCase()] ?? { label: type, ...FALLBACK };
}

const STAGE_LABELS: Record<string, string> = {
  baby: "Baby",
  base: "Base",
  fase1: "Fase 1",
  fase2: "Fase 2",
};

export function stageLabel(entry: PokemonEntry): string {
  const labels = [STAGE_LABELS[entry.kinship.stage] ?? entry.kinship.stage ?? "Forma"];
  if (entry.kinship.isMega) labels.push("Mega");
  if (entry.kinship.isGigamax) labels.push("Gigamax");
  if (entry.kinship.isAlternativeForm && !entry.kinship.isMega && !entry.kinship.isGigamax) {
    labels.push("Forma alternativa");
  }
  return labels.join(" · ");
}


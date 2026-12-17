# Pokémon module
- Badge teams and validation live in `badges.ts`; all six members must debut in the region's generation. Why: one versioned definition keeps awards and board aligned.
- Unlocks and medal awards are pure transitions in `collection.ts`; persist medal ids before queuing notifications, and grant retroactive medals when the Portamedaglie is used (`unlockBadgeRegionAndAward`), with the board-open effect as idempotent fallback. Why: reloads and duplicate catches must never award a second bag.
- The board reuses `PokemonCollection` details and `CachedAssetImage`; activity bonus notices go through `rewardNotifications`. Why: identical details and sequential, offline-capable rewards.
- Favorites are a component-state AND filter in all four tabs; disabled type/rarity filters do not apply to irrelevant inventory tabs. Why: consistent results without changing canonical Pokédex order.
- Board members use `badgeMemberState` + `BADGE_MEMBER_CLASS` (owned / `pkmn-obtainable` / `pkmn-locked-sprite`). Why: same three states as the Pokédex grid.
- The collection travels in the app CSV backup after `CSV_PKMN_MARKER`; merge (`mergeCollectionStates`) takes maxima and unions. Why: one backup file, and importing twice must not duplicate anything.

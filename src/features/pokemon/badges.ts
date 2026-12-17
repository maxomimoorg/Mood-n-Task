import type { PokemonEntry } from "./catalog";
import { REGIONS } from "./catalogInfo";
import { pokemonGeneration } from "./progression";

export const MEDAL_BOX_ID = "medal-box";
export interface BadgeDefinition {
  id: string;
  regionId: string;
  leader: string;
  team: readonly string[];
}
/** Versioned teams: every id is a native species from the region's generation. */
export const BADGES: readonly BadgeDefinition[] = [
  {"id": "kanto-boulder", "regionId": "kanto", "leader": "Brock · Roccia", "team": ["geodude", "graveler", "onix", "rhyhorn", "omanyte", "kabuto"]},
  {"id": "kanto-cascade", "regionId": "kanto", "leader": "Misty · Acqua", "team": ["psyduck", "golduck", "staryu", "starmie", "seaking", "lapras"]},
  {"id": "kanto-thunder", "regionId": "kanto", "leader": "Lt. Surge · Elettro", "team": ["voltorb", "electrode", "pikachu", "raichu", "magnemite", "magneton"]},
  {"id": "kanto-rainbow", "regionId": "kanto", "leader": "Erika · Erba", "team": ["gloom", "vileplume", "weepinbell", "victreebel", "tangela", "parasect"]},
  {"id": "kanto-soul", "regionId": "kanto", "leader": "Koga · Veleno", "team": ["koffing", "weezing", "grimer", "muk", "venomoth", "golbat"]},
  {"id": "kanto-marsh", "regionId": "kanto", "leader": "Sabrina · Psico", "team": ["abra", "kadabra", "alakazam", "mr_mime", "drowzee", "hypno"]},
  {"id": "kanto-volcano", "regionId": "kanto", "leader": "Blaine · Fuoco", "team": ["ponyta", "rapidash", "growlithe", "arcanine", "magmar", "ninetales"]},
  {"id": "kanto-earth", "regionId": "kanto", "leader": "Giovanni · Terra", "team": ["dugtrio", "nidoqueen", "nidoking", "rhyhorn", "rhydon", "sandslash"]},
  {"id": "johto-zephyr", "regionId": "johto", "leader": "Valerio · Volante", "team": ["noctowl", "skarmory", "murkrow", "delibird", "yanma", "xatu"]},
  {"id": "johto-hive", "regionId": "johto", "leader": "Raffaello · Coleottero", "team": ["heracross", "shuckle", "pineco", "forretress", "ariados", "ledian"]},
  {"id": "johto-plain", "regionId": "johto", "leader": "Chiara · Normale", "team": ["miltank", "girafarig", "teddiursa", "ursaring", "aipom", "stantler"]},
  {"id": "johto-fog", "regionId": "johto", "leader": "Angelo · Spettro & Notte", "team": ["misdreavus", "murkrow", "houndour", "houndoom", "umbreon", "noctowl"]},
  {"id": "johto-storm", "regionId": "johto", "leader": "Furio · Lotta & Combattenti", "team": ["heracross", "hitmontop", "tyrogue", "ursaring", "granbull", "donphan"]},
  {"id": "johto-mineral", "regionId": "johto", "leader": "Jasmine · Acciaio & Roccia", "team": ["steelix", "skarmory", "scizor", "forretress", "shuckle", "sudowoodo"]},
  {"id": "johto-glacier", "regionId": "johto", "leader": "Alfredo · Ghiaccio", "team": ["piloswine", "delibird", "sneasel", "smoochum", "swinub", "mantine"]},
  {"id": "johto-rising", "regionId": "johto", "leader": "Sandra · Drago & Rettili", "team": ["kingdra", "tyranitar", "feraligatr", "dunsparce", "steelix", "yanma"]},
  {"id": "hoenn-stone", "regionId": "hoenn", "leader": "Petra · Roccia", "team": ["nosepass", "cradily", "armaldo", "lileep", "anorith", "relicanth"]},
  {"id": "hoenn-knuckle", "regionId": "hoenn", "leader": "Rudi · Lotta", "team": ["makuhita", "hariyama", "meditite", "medicham", "breloom", "combusken"]},
  {"id": "hoenn-dynamo", "regionId": "hoenn", "leader": "Walter · Elettro & Meccanica", "team": ["electrike", "manectric", "plusle", "minun", "mawile", "castform"]},
  {"id": "hoenn-heat", "regionId": "hoenn", "leader": "Fiammetta · Fuoco", "team": ["torkoal", "camerupt", "numel", "blaziken", "torchic", "combusken"]},
  {"id": "hoenn-balance", "regionId": "hoenn", "leader": "Norman · Normale", "team": ["slakoth", "vigoroth", "slaking", "linoone", "spinda", "exploud"]},
  {"id": "hoenn-feather", "regionId": "hoenn", "leader": "Alice · Volante", "team": ["swablu", "altaria", "pelipper", "tropius", "swellow", "ninjask"]},
  {"id": "hoenn-mind", "regionId": "hoenn", "leader": "Tell & Pat · Psico", "team": ["lunatone", "solrock", "claydol", "baltoy", "chimecho", "gardevoir"]},
  {"id": "hoenn-rain", "regionId": "hoenn", "leader": "Rodolfo / Adriano · Acqua", "team": ["luvdisc", "whiscash", "sealeo", "walrein", "crawdaunt", "milotic"]},
  {"id": "sinnoh-coal", "regionId": "sinnoh", "leader": "Pedro · Roccia", "team": ["cranidos", "rampardos", "probopass", "shieldon", "bastiodon", "rhyperior"]},
  {"id": "sinnoh-forest", "regionId": "sinnoh", "leader": "Gardenia · Erba", "team": ["cherubi", "cherrim", "roserade", "tangrowth", "carnivine", "abomasnow"]},
  {"id": "sinnoh-cobble", "regionId": "sinnoh", "leader": "Marzia · Lotta", "team": ["lucario", "toxicroak", "riolu", "gallade", "croagunk", "monferno"]},
  {"id": "sinnoh-fen", "regionId": "sinnoh", "leader": "Omar · Acqua", "team": ["floatzel", "gastrodon", "buizel", "finneon", "lumineon", "mantyke"]},
  {"id": "sinnoh-relic", "regionId": "sinnoh", "leader": "Fannie · Spettro", "team": ["drifblim", "drifloon", "mismagius", "dusknoir", "spiritomb", "froslass"]},
  {"id": "sinnoh-mine", "regionId": "sinnoh", "leader": "Ferruccio · Acciaio", "team": ["bronzor", "bronzong", "bastiodon", "magnezone", "lucario", "shieldon"]},
  {"id": "sinnoh-icicle", "regionId": "sinnoh", "leader": "Bianca · Ghiaccio", "team": ["snover", "abomasnow", "froslass", "weavile", "glaceon", "mamoswine"]},
  {"id": "sinnoh-beacon", "regionId": "sinnoh", "leader": "Corrado · Elettro", "team": ["luxray", "luxio", "electivire", "magnezone", "pachirisu", "rotom"]},
  {"id": "unova-trio", "regionId": "unova", "leader": "Trio Capipalestra · Elementale", "team": ["pansage", "pansear", "panpour", "simisage", "simisear", "simipour"]},
  {"id": "unova-basic", "regionId": "unova", "leader": "Aloé / Komor · Normale", "team": ["herdier", "watchog", "stoutland", "bouffalant", "cinccino", "unfezant"]},
  {"id": "unova-toxic", "regionId": "unova", "leader": "Velia · Veleno", "team": ["venipede", "whirlipede", "scolipede", "trubbish", "garbodor", "amoonguss"]},
  {"id": "unova-insect", "regionId": "unova", "leader": "Artie · Coleottero", "team": ["dwebble", "crustle", "leavanny", "scolipede", "escavalier", "accelgor"]},
  {"id": "unova-bolt", "regionId": "unova", "leader": "Camelia · Elettro", "team": ["emolga", "zebstrika", "galvantula", "joltik", "eelektross", "stunfisk"]},
  {"id": "unova-quake", "regionId": "unova", "leader": "Rafan · Terra", "team": ["drilbur", "excadrill", "krokorok", "krookodile", "palpitoad", "seismitoad"]},
  {"id": "unova-jet", "regionId": "unova", "leader": "Anemone · Volante", "team": ["swoobat", "unfezant", "swanna", "braviary", "mandibuzz", "sigilyph"]},
  {"id": "unova-freeze", "regionId": "unova", "leader": "Silicobaldo · Ghiaccio", "team": ["vanillite", "vanillish", "vanilluxe", "cryogonal", "cubchoo", "beartic"]},
  {"id": "unova-legend", "regionId": "unova", "leader": "Aristide / Iris · Drago", "team": ["axew", "fraxure", "haxorus", "druddigon", "deino", "zweilous"]},
  {"id": "unova-wave", "regionId": "unova", "leader": "Ciprian · Acqua", "team": ["tirtouga", "carracosta", "frillish", "jellicent", "alomomola", "basculin"]},
  {"id": "kalos-bug", "regionId": "kalos", "leader": "Violetta · Coleottero & Bosco", "team": ["scatterbug", "spewpa", "vivillon", "flabebe", "floette", "gogoat"]},
  {"id": "kalos-cliff", "regionId": "kalos", "leader": "Lino · Roccia", "team": ["amaura", "tyrunt", "aurorus", "tyrantrum", "binacle", "barbaracle"]},
  {"id": "kalos-rumble", "regionId": "kalos", "leader": "Ornella · Lotta & Brawler", "team": ["pancham", "pangoro", "hawlucha", "chesnaught", "diggersby", "barbaracle"]},
  {"id": "kalos-plant", "regionId": "kalos", "leader": "Amaro · Erba", "team": ["skiddo", "gogoat", "phantump", "trevenant", "pumpkaboo", "gourgeist"]},
  {"id": "kalos-voltage", "regionId": "kalos", "leader": "Lem · Elettro & Ingegno", "team": ["helioptile", "heliolisk", "dedenne", "klefki", "carbink", "aegislash"]},
  {"id": "kalos-fairy", "regionId": "kalos", "leader": "Valérie · Folletto", "team": ["spritzee", "aromatisse", "swirlix", "slurpuff", "sylveon", "florges"]},
  {"id": "kalos-psychic", "regionId": "kalos", "leader": "Astra · Psico & Mistico", "team": ["espurr", "meowstic", "inkay", "malamar", "delphox", "gourgeist"]},
  {"id": "kalos-iceberg", "regionId": "kalos", "leader": "Edel · Ghiaccio & Inverno", "team": ["bergmite", "avalugg", "amaura", "aurorus", "furfrou", "noivern"]},
  {"id": "galar-grass", "regionId": "galar", "leader": "Yarrow · Erba", "team": ["gossifleur", "eldegoss", "applin", "flapple", "appletun", "rillaboom"]},
  {"id": "galar-water", "regionId": "galar", "leader": "Azzurra · Acqua", "team": ["arrokuda", "barraskewda", "chewtle", "drednaw", "cramorant", "inteleon"]},
  {"id": "galar-fire", "regionId": "galar", "leader": "Kabu · Fuoco", "team": ["sizzlipede", "centiskorch", "rolycoly", "carkol", "coalossal", "cinderace"]},
  {"id": "galar-fighting", "regionId": "galar", "leader": "Fabia · Lotta & Brawler", "team": ["clobbopus", "grapploct", "sirfetchd", "falinks", "sneasler", "obstagoon"]},
  {"id": "galar-ghost", "regionId": "galar", "leader": "Onion · Spettro", "team": ["sinistea", "polteageist", "cursola", "runerigus", "dreepy", "drakloak"]},
  {"id": "galar-fairy", "regionId": "galar", "leader": "Poppy · Folletto", "team": ["milcery", "alcremie", "hatenna", "hattrem", "hatterene", "grimmsnarl"]},
  {"id": "galar-rock", "regionId": "galar", "leader": "Gordie · Roccia", "team": ["rolycoly", "carkol", "coalossal", "stonjourner", "chewtle", "drednaw"]},
  {"id": "galar-ice", "regionId": "galar", "leader": "Melony · Ghiaccio", "team": ["snom", "frosmoth", "eiscue", "mr_rime", "arctozolt", "arctovish"]},
  {"id": "galar-dark", "regionId": "galar", "leader": "Ginepro · Buio", "team": ["nickit", "thievul", "morgrem", "grimmsnarl", "morpeko", "obstagoon"]},
  {"id": "galar-dragon", "regionId": "galar", "leader": "Laburno · Drago", "team": ["applin", "flapple", "appletun", "duraludon", "drakloak", "dragapult"]},
  {"id": "paldea-bug", "regionId": "paldea", "leader": "Aceria · Coleottero", "team": ["tarountula", "spidops", "nymble", "lokix", "rellor", "rabsca"]},
  {"id": "paldea-grass", "regionId": "paldea", "leader": "Brassius · Erba", "team": ["smoliv", "dolliv", "arboliva", "capsakid", "scovillain", "brambleghast"]},
  {"id": "paldea-electric", "regionId": "paldea", "leader": "Kissara · Elettro", "team": ["wattrel", "kilowattrel", "tadbulb", "bellibolt", "pawmi", "pawmot"]},
  {"id": "paldea-water", "regionId": "paldea", "leader": "Algaro · Acqua", "team": ["wiglett", "wugtrio", "finizen", "palafin", "veluza", "dondozo"]},
  {"id": "paldea-normal", "regionId": "paldea", "leader": "Ubaldo · Normale", "team": ["tandemaus", "maushold", "lechonk", "oinkologne", "dudunsparce", "cyclizar"]},
  {"id": "paldea-ghost", "regionId": "paldea", "leader": "Lima · Spettro", "team": ["greavard", "houndstone", "bramblin", "brambleghast", "ceruledge", "gholdengo"]},
  {"id": "paldea-psychic", "regionId": "paldea", "leader": "Tulipa · Psico", "team": ["flittle", "espathra", "rabsca", "farigiraf", "armarouge", "veluza"]},
  {"id": "paldea-ice", "regionId": "paldea", "leader": "Grusha · Ghiaccio", "team": ["cetoddle", "cetitan", "frigibax", "arctibax", "baxcalibur", "spidops"]},
];
export function badgesForRegion(regionId: string): readonly BadgeDefinition[] {
  return BADGES.filter((badge) => badge.regionId === regionId);
}
export function badgeCompleted(badge: BadgeDefinition, owned: Record<string, number>): boolean {
  return badge.team.every((id) => (owned[id] ?? 0) > 0);
}
export type BadgeMemberState = "owned" | "missing" | "locked";
/** Three board states shared with the Pokédex grid: owned, obtainable but missing, locked. */
export function badgeMemberState(isOwned: boolean, boardUnlocked: boolean, isLocked: boolean): BadgeMemberState {
  if (isOwned) return "owned";
  return !boardUnlocked || isLocked ? "locked" : "missing";
}
export const BADGE_MEMBER_CLASS: Record<BadgeMemberState, string> = {
  owned: "",
  missing: "pkmn-obtainable",
  locked: "pkmn-locked-sprite",
};
export function badgeImageUrl(badge: BadgeDefinition): string {
  return `/pkmn-assets/badge-icons/${badge.id}.png`;
}
/** Catalog validation also rejects missing ids; an unknown sprite cannot silently complete a team. */
export function invalidBadgeTeams(pokemon: readonly Pick<PokemonEntry, "id" | "generation" | "dexNumber">[]): string[] {
  const byId = new Map(pokemon.map((entry) => [entry.id, entry]));
  return BADGES.flatMap((badge) => {
    const generation = REGIONS.find((region) => region.id === badge.regionId)?.generation;
    return badge.team.flatMap((id) => {
      const entry = byId.get(id);
      return !entry || pokemonGeneration(entry) !== generation ? [`${badge.id}:${id}`] : [];
    });
  });
}

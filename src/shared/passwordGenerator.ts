import type { PassphraseOptions, RandomPasswordOptions } from "./types.js";

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const UPPER_NO_AMB = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const LOWER_NO_AMB = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "0123456789";
const DIGITS_NO_AMB = "23456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.?/";

const FR_WORDS = [
  "abeille", "abricot", "accord", "acier", "agate", "aigle", "alpin", "ambre",
  "ancre", "ananas", "ardoise", "argent", "atlas", "aurore", "automne", "aviron",
  "balade", "balcon", "bambou", "banane", "barque", "basalte", "bassin", "beffroi",
  "belier", "berceau", "bison", "blason", "bleuet", "bocage", "boussole", "braise",
  "brume", "buisson", "cabane", "cactus", "cadran", "caillou", "calme", "camelia",
  "canard", "canyon", "capuche", "carafe", "caravelle", "carotte", "cascade", "castor",
  "cedre", "cerise", "chamois", "chantier", "chapeau", "charbon", "cheval", "cigale",
  "citron", "clairon", "cloche", "cobra", "colibri", "colline", "comete", "compas",
  "corail", "corbeau", "corniche", "coton", "couloir", "coupole", "courant", "cratere",
  "crayon", "crevette", "cristal", "crocus", "cyclamen", "dauphin", "delta", "diamant",
  "dune", "eclair", "ecume", "ecureuil", "edifice", "elixirs", "emeraude", "enclume",
  "energie", "erable", "escale", "esquisse", "etoile", "etrier", "falaise", "farine",
  "faucon", "fenouil", "feuille", "fiacre", "figuier", "flocon", "floride", "foret",
  "foudre", "fougasse", "fraise", "framboise", "fregate", "frelon", "galaxie", "galet",
  "garance", "gazelle", "geyser", "girafe", "glacier", "goeland", "gondole", "granit",
  "grenade", "grillon", "guitare", "halogene", "hamac", "haricot", "harpon", "herisson",
  "hibou", "horizon", "houle", "iceberg", "iguane", "indigo", "iris", "ivoire",
  "jasmin", "jonquille", "journal", "kayak", "koala", "lagon", "lampe", "lanterne",
  "lapin", "lavande", "lemurien", "leopard", "libellule", "licorne", "lilas", "lingot",
  "lion", "loutre", "luciole", "lumiere", "lutin", "lychee", "mandarine", "mangue",
  "marbre", "marine", "marmotte", "marteau", "melon", "menthe", "mercure", "merle",
  "meteore", "miel", "mimosa", "mirage", "mistral", "moineau", "mousse", "muguet",
  "murmure", "myrtille", "nacre", "nautilus", "navire", "nebuleuse", "nectar", "neige",
  "nenuphar", "nickel", "noisette", "nomade", "nuage", "oasis", "ocean", "oiseau",
  "olivier", "ombrelle", "opale", "orage", "orange", "orchidee", "orion", "otarie",
  "ouragan", "oursin", "palmier", "panda", "panthere", "papillon", "parfum", "pastiche",
  "pavillon", "pecheur", "pegase", "pelican", "pensee", "perle", "phare", "phoenix",
  "piano", "pierre", "pinson", "pirogue", "pistache", "pivoine", "plage", "planete",
  "platane", "plume", "poivron", "polaire", "pomme", "ponant", "prairie", "prisme",
  "prune", "puzzle", "quartz", "radeau", "raisin", "rapace", "rayon", "recif",
  "refuge", "reglisse", "renard", "rivage", "riviere", "rocher", "romarin", "rosace",
  "roseau", "rossignol", "rubis", "ruisseau", "sable", "safran", "saphir", "sarcelle",
  "savane", "scarabee", "sureau", "sequoia", "serpent", "silex", "sirius", "soleil",
  "sommet", "sonate", "sorbet", "source", "statue", "studio", "suricate", "sycomore",
  "tamarin", "tango", "tapis", "tigre", "tilleul", "titan", "toiture", "tonnerre",
  "topaze", "torrent", "tortue", "toucan", "trefle", "trident", "tulipe", "tundra",
  "turbine", "turquoise", "univers", "vallee", "vanille", "vapeur", "velours", "verger",
  "vermeil", "verveine", "vestige", "violon", "vipere", "vitesse", "voilier", "volcan",
  "voyage", "zephyr", "zinc", "zodiaque",
];

const EN_WORDS = [
  "acorn", "amber", "anchor", "apple", "apricot", "arctic", "arrow", "aspen",
  "atlas", "aurora", "autumn", "badge", "bamboo", "banjo", "banyan", "barley",
  "basalt", "beacon", "beaver", "berry", "birch", "bison", "blazer", "bloom",
  "blossom", "boulder", "breeze", "bridge", "bronze", "brook", "bubble", "bucket",
  "cactus", "canyon", "carbon", "castle", "cedar", "celery", "chalet", "cherry",
  "cinder", "citrus", "cliff", "clover", "cobalt", "coffee", "comet", "compass",
  "copper", "coral", "cougar", "coyote", "cradle", "crater", "creek", "crimson",
  "crystal", "cypress", "dagger", "daisy", "dawn", "delta", "desert", "diamond",
  "dolphin", "dragon", "drizzle", "dune", "eagle", "echo", "eclipse", "emerald",
  "engine", "equinox", "falcon", "feather", "fennel", "ferret", "fiddle", "fjord",
  "flame", "flint", "forest", "fossil", "fox", "frost", "galaxy", "garden",
  "garlic", "garnet", "geyser", "ginger", "glacier", "globe", "gondola", "granite",
  "gravel", "griffin", "groove", "guitar", "harbor", "harvest", "hawk", "hazel",
  "helium", "helmet", "heron", "hickory", "horizon", "hornet", "hybrid", "iceberg",
  "iguana", "indigo", "iris", "island", "ivory", "jacket", "jaguar", "jasmine",
  "jasper", "javelin", "juniper", "kayak", "kettle", "kestrel", "kiwi", "koala",
  "lagoon", "lantern", "larch", "laser", "laurel", "lava", "lemon", "leopard",
  "lichen", "lilac", "linden", "lion", "lizard", "lotus", "lunar", "lynx",
  "magnet", "magpie", "mango", "maple", "marble", "meadow", "melon", "mercury",
  "meteor", "mint", "mirage", "mirror", "mitten", "monarch", "monsoon", "moon",
  "mosaic", "moss", "mountain", "muffin", "nebula", "nectar", "needle", "neon",
  "nettle", "nickel", "nimbus", "north", "nutmeg", "oasis", "ocean", "olive",
  "onyx", "opal", "orange", "orbit", "orchid", "oriole", "osprey", "otter",
  "owl", "oxygen", "paddle", "palace", "panda", "panther", "papaya", "parade",
  "parrot", "pebble", "pelican", "pepper", "petrel", "phantom", "phoenix", "piano",
  "picnic", "pigeon", "pillow", "pine", "pirate", "planet", "plasma", "plaza",
  "plover", "plum", "pocket", "polar", "poplar", "portal", "prairie", "prism",
  "puffin", "pulse", "puma", "pumpkin", "puzzle", "python", "quartz", "quiver",
  "rabbit", "radar", "radish", "rainbow", "raptor", "raven", "record", "redwood",
  "reef", "relic", "ribbon", "ridge", "ripple", "river", "robin", "rocket",
  "rosemary", "ruby", "rudder", "saffron", "sage", "salmon", "sand", "sapphire",
  "saturn", "scarab", "schooner", "scooter", "scroll", "season", "sequoia", "shadow",
  "shell", "shield", "shimmer", "sierra", "signal", "silver", "sketch", "skyline",
  "slate", "snow", "solar", "solstice", "sonar", "sonnet", "sorrel", "spark",
  "sparrow", "spectra", "spice", "spider", "spiral", "spruce", "squid", "star",
  "static", "steam", "stellar", "stone", "storm", "stream", "stride", "summit",
  "sunbeam", "sunset", "swift", "sycamore", "tangerine", "target", "teapot", "temple",
  "terra", "thistle", "thunder", "tiger", "timber", "topaz", "torch", "torrent",
  "toucan", "trail", "treasure", "trident", "trolley", "tundra", "tunnel", "turbine",
  "turtle", "twilight", "umber", "unicorn", "valley", "vanilla", "velvet", "vertex",
  "vesper", "vessel", "violet", "viper", "vivid", "volcano", "voyage", "walnut",
  "walrus", "wander", "wave", "whisper", "willow", "window", "winter", "wizard",
  "wombat", "zenith", "zephyr", "zinc", "zodiac",
];

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const range = 0x100000000;
  const limit = range - (range % maxExclusive);
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % maxExclusive;
    }
  }
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateRandomPassword(opts: RandomPasswordOptions): string {
  const length = Math.max(8, Math.min(64, Math.round(opts.length)));
  const pools: string[] = [];

  if (opts.uppercase) pools.push(opts.excludeAmbiguous ? UPPER_NO_AMB : UPPER);
  if (opts.lowercase) pools.push(opts.excludeAmbiguous ? LOWER_NO_AMB : LOWER);
  if (opts.digits) pools.push(opts.excludeAmbiguous ? DIGITS_NO_AMB : DIGITS);
  if (opts.symbols) pools.push(SYMBOLS);

  if (pools.length === 0) {
    pools.push(LOWER, DIGITS);
  }

  const combined = pools.join("");
  const chars: string[] = [];

  // Guarantee at least one character from each enabled pool
  for (const pool of pools) {
    if (chars.length < length) {
      chars.push(pool[secureRandomInt(pool.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[secureRandomInt(combined.length)]);
  }

  return shuffle(chars).join("");
}

export function generatePassphrase(opts: PassphraseOptions): string {
  const count = Math.max(3, Math.min(8, Math.round(opts.wordCount)));
  const list = opts.language === "en" ? EN_WORDS : FR_WORDS;
  const words: string[] = [];

  for (let i = 0; i < count; i++) {
    let word = list[secureRandomInt(list.length)];
    if (opts.capitalize) {
      word = word[0].toUpperCase() + word.slice(1);
    }
    words.push(word);
  }

  if (opts.appendDigit && words.length > 0) {
    const idx = secureRandomInt(words.length);
    words[idx] = `${words[idx]}${secureRandomInt(100)}`;
  }

  return words.join(opts.separator);
}

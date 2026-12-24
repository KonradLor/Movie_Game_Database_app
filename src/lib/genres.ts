// Žanrų pavadinimai trimis kalbomis (NFR-06, LD4 P-10). TMDB ir IGDB žanrai DB saugomi
// kaip žymos (Tag); seni įrašai gali turėti vokiškus pavadinimus. Rodant verčiama, o
// išsaugant grąžinama į vieną kanoninį (anglišką) vardą, kad „Drama“ ir „Drama (DE)“
// netaptų dviem žymomis. Vertimai kiekvienoje kalboje unikalūs (tikrina testas).

import { toAppLocale } from "./locale";

// [EN (kanoninis), LT, DE]
export const GENRES: readonly (readonly [string, string, string])[] = [
  // TMDB filmai ir serialai
  ["Action", "Veiksmo", "Action"],
  ["Adventure", "Nuotykių", "Abenteuer"],
  ["Animation", "Animacija", "Animation"],
  ["Comedy", "Komedija", "Komödie"],
  ["Crime", "Kriminalinis", "Krimi"],
  ["Documentary", "Dokumentinis", "Dokumentarfilm"],
  ["Drama", "Drama", "Drama"],
  ["Family", "Šeimai", "Familie"],
  ["Fantasy", "Maginė fantastika", "Fantasy"],
  ["History", "Istorinis", "Historie"],
  ["Horror", "Siaubo", "Horror"],
  ["Music", "Muzika", "Musik"],
  ["Mystery", "Mistinis", "Mystery"],
  ["Romance", "Romantinis", "Liebesfilm"],
  ["Science Fiction", "Mokslinė fantastika", "Science Fiction"],
  ["TV Movie", "Televizijos filmas", "TV-Film"],
  ["Thriller", "Trileris", "Thriller"],
  ["War", "Karinis", "Kriegsfilm"],
  ["Western", "Vesternas", "Western"],
  ["Action & Adventure", "Veiksmo ir nuotykių", "Action & Abenteuer"],
  ["Kids", "Vaikams", "Kinder"],
  ["News", "Žinios", "Nachrichten"],
  ["Reality", "Realybės šou", "Reality-TV"],
  ["Sci-Fi & Fantasy", "Fantastika", "Sci-Fi & Fantasy"],
  ["Soap", "Muilo opera", "Seifenoper"],
  ["Talk", "Pokalbių laida", "Talkshow"],
  ["War & Politics", "Karas ir politika", "Krieg & Politik"],
  // IGDB žaidimai
  ["Point-and-click", "Rodyk ir spausk", "Point-and-Click"],
  ["Fighting", "Kovos", "Kampfspiel"],
  ["Shooter", "Šaudyklė", "Shooter"],
  ["Platform", "Platforminis", "Plattformspiel"],
  ["Puzzle", "Galvosūkis", "Rätselspiel"],
  ["Racing", "Lenktynės", "Rennspiel"],
  ["Real Time Strategy (RTS)", "Realaus laiko strategija", "Echtzeitstrategie"],
  ["Role-playing (RPG)", "Vaidmenų (RPG)", "Rollenspiel (RPG)"],
  ["Simulator", "Simuliatorius", "Simulation"],
  ["Sport", "Sporto", "Sportspiel"],
  ["Strategy", "Strategija", "Strategie"],
  ["Turn-based strategy (TBS)", "Ėjimų strategija", "Rundenstrategie"],
  ["Tactical", "Taktinis", "Taktik"],
  ["Hack and slash/Beat 'em up", "Kapok ir mušk", "Hack and Slash"],
  ["Quiz/Trivia", "Viktorina", "Quiz"],
  ["Pinball", "Pinbolas", "Flipper"],
  ["Indie", "Nepriklausomų kūrėjų", "Indie"],
  ["Arcade", "Arkadinis", "Arcade"],
  ["Visual Novel", "Vizualinė novelė", "Visual Novel"],
  ["Card & Board Game", "Kortų ir stalo žaidimas", "Karten- & Brettspiel"],
  ["MOBA", "MOBA", "MOBA"],
];

const byAnyName = new Map<string, readonly [string, string, string]>();
// Pirmiausia angliški (kanoniniai) vardai, tada vertimai - kanoninis visada laimi.
for (const g of GENRES) byAnyName.set(g[0].toLowerCase(), g);
for (const g of GENRES)
  for (const n of [g[1], g[2]]) {
    const k = n.toLowerCase();
    if (!byAnyName.has(k)) byAnyName.set(k, g);
  }

// Bet kurios kalbos žanras -> kanoninis angliškas; nežinoma (paties sukurta) žyma nekeičiama.
export function canonicalTag(name: string): string {
  const n = name.trim();
  return byAnyName.get(n.toLowerCase())?.[0] ?? n;
}

export function genreLabel(name: string, locale: string): string {
  const g = byAnyName.get(name.trim().toLowerCase());
  if (!g) return name;
  const loc = toAppLocale(locale);
  return loc === "lt" ? g[1] : loc === "de" ? g[2] : g[0];
}

// Žymų sąrašas rodymui: išversta ir be pasikartojimų („Adventure“ + „Abenteuer“ -> viena).
export function genreLabels(names: string[], locale: string): string[] {
  return [...new Set(names.map((n) => genreLabel(n, locale)))];
}

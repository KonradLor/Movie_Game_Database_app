import type { TileItem } from "@/components/MediaTile";

// Pavyzdžiai lankytojui, kol „Visiems“ įrašų mažiau nei 6 (FR-01). Tai NE vartotojų
// įrašai: plytelės pažymėtos „Pavyzdys“, be autoriaus ir be nuorodos. Pavadinimai ir
// plakatai iš TMDB / IGDB (tikrinta 2026-12-24).
const tmdb = (p: string) => `https://image.tmdb.org/t/p/w342/${p}`;
const base = { visibility: "EVERYONE" as const };

export const SAMPLE_TILES: TileItem[] = [
  { ...base, id: "s1", type: "MOVIE", title: "The Colors Within", translations: { lt: { title: "Vidinės spalvos" } }, year: 2024, durationMin: 101, rating: 5, posterUrl: tmdb("gOWDvzglcQZOQPqGfVF6hfOhMNT.jpg") },
  { ...base, id: "s2", type: "SERIES", title: "Silo", translations: { lt: { title: "Bunkeris" } }, year: 2023, durationMin: null, rating: 5, posterUrl: tmdb("r2QXomqKjkKHVtYGGtkf2l2Y7go.jpg") },
  { ...base, id: "s3", type: "GAME", title: "Rise of the Tomb Raider", year: 2015, durationMin: null, rating: 4, posterUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/co1rqa.jpg" },
  { ...base, id: "s4", type: "MOVIE", title: "Castle in the Sky", translations: { lt: { title: "Dangaus pilis Laputa" }, de: { title: "Das Schloss im Himmel" } }, year: 1986, durationMin: 125, rating: 5, posterUrl: tmdb("41XxSsJc5OrulP0m7TrrUeO2hoz.jpg") },
  { ...base, id: "s5", type: "MOVIE", title: "Saving Private Ryan", translations: { lt: { title: "Gelbstint eilinį Rajaną" }, de: { title: "Der Soldat James Ryan" } }, year: 1998, durationMin: 169, rating: 4, posterUrl: tmdb("uqx37cS8cpHg8U35f9U5IBlrCV3.jpg") },
  { ...base, id: "s6", type: "MOVIE", title: "Toy Story", translations: { lt: { title: "Žaislų istorija" } }, year: 1995, durationMin: 81, rating: 5, posterUrl: tmdb("uXDfjJbdP4ijW5hWSBrPrlKpxab.jpg") },
];

// VIENINTELĖ vieta, kur sprendžiama, kas mato svetimą įrašą (NFR-07). Naujas ekranas,
// rodantis kito žmogaus įrašus, privalo naudoti šias funkcijas, o ne tikrinti
// `visibility` pats.
//
//   EVERYONE -> „Visiems“:  bet kas, ir neprisijungęs
//   PUBLIC   -> „Draugams“: savininkas ir patvirtinti draugai (istorinis pavadinimas!)
//   PRIVATE  -> „Tik man“:  tik savininkas
//   UNLISTED -> senas „Tik su nuoroda“, veikia kaip PRIVATE

import type { Visibility } from "@prisma/client";

// Kas rodoma draugui: „Draugams“ ir „Visiems“.
export const FRIEND_VISIBLE: Visibility[] = ["PUBLIC", "EVERYONE"];

// Ką siūlo forma (tvarka kaip ekrane). UNLISTED nesiūlomas.
export const VISIBILITY_LEVELS = ["EVERYONE", "PUBLIC", "PRIVATE"] as const;
export type VisibilityLevel = (typeof VISIBILITY_LEVELS)[number];
export const DEFAULT_VISIBILITY: VisibilityLevel = "PUBLIC";

export function visibleToFriend(v: Visibility): boolean {
  return FRIEND_VISIBLE.includes(v);
}

// Ar žiūrintis žmogus gali matyti įrašą. isFriend = patvirtinta draugystė su savininku.
export function canViewItem(
  item: { userId: string; visibility: Visibility },
  viewerId: string | null,
  isFriend: boolean
): boolean {
  if (viewerId !== null && viewerId === item.userId) return true;
  if (item.visibility === "EVERYONE") return true;
  if (item.visibility === "PUBLIC") return viewerId !== null && isFriend;
  return false;
}

// Formos reikšmė -> lygis. Nežinoma reikšmė NIEKADA neišplečia matomumo.
export function parseVisibility(v: unknown, fallback: Visibility): Visibility {
  return (VISIBILITY_LEVELS as readonly unknown[]).includes(v) ? (v as Visibility) : fallback;
}

// API reikšmė: nenurodyta -> undefined (sprendžia kviečiantis), o nurodyta, bet nežinoma
// ar sena (UNLISTED) -> „Tik man“, kad įrašas netyčia netaptų matomas draugams.
export function apiVisibility(v: unknown): Visibility | undefined {
  return v === undefined || v === null ? undefined : parseVisibility(v, "PRIVATE");
}

// Vardas, rodomas NE draugams (viešame sąraše). El. pašto ir draugo kodo neatskleidžiam:
// jei varde yra „@“ arba vardo nėra, grąžinam null (ekranas rodo „Narys“).
export function publicName(name: string | null | undefined): string | null {
  const n = name?.trim();
  return n && !n.includes("@") ? n : null;
}

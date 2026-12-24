import { cache } from "react";
import { auth } from "@/auth";
import { db } from "./db";
import { REGISTRATION_OPEN } from "./links";
import { decryptSecret, encryptSecret, isEncrypted } from "./secret-box";

// Dabartinis prisijunges vartotojas (DB irasas). Pirma karta prisijungus -
// sukuriamas User irasas ir priskiriamas userNumber (eiles nr. - API gating'ui).
// Tapatybes raktas: el. pastas (Authentik sub_mode=email).

export interface CurrentUser {
  id: string;
  userNumber: number;
  isAdmin: boolean;
  email: string | null;
  name: string | null;
  // Savi API raktai (FAZE C). null = nesukonfigūruoti.
  tmdbReadToken: string | null;
  tmdbApiKey: string | null;
  twitchClientId: string | null;
  twitchClientSecret: string | null;
  // Suaugusiuju turinio leidimas (numatytai false = blokuota).
  allowAdult: boolean;
  // Kada paskutini karta ziurejo sekimo srauta (badge skaiciavimui). null = niekada.
  followFeedSeenAt: Date | null;
}

// cache(): viena uzklausa per puslapio atvaizdavima. TopBar ir puslapis vartotojo praso
// tuo paciu metu, tad be sito pirmas prisijungimas galejo kurti ta pati User du kartus.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const email = session?.user?.email ?? null;
  if (!email) return null;

  const key = email.toLowerCase();
  const sName = session?.user?.name ?? null;

  let user = await db.user.findUnique({ where: { sub: key } });
  if (!user) {
    const isAdmin = key === (process.env.ADMIN_EMAIL || "").toLowerCase();
    if (!REGISTRATION_OPEN && !isAdmin) return null; // registracija uzdaryta - nekuriam
    // Naujas vartotojas - priskiriam seka nr. (kiek jau yra + 1)
    const count = await db.user.count();
    user = await db.user.create({
      data: {
        sub: key,
        email,
        name: sName,
        userNumber: count + 1,
        isAdmin,
      },
    });
  } else if ((sName && sName !== user.name) || email !== user.email) {
    // Atnaujinam varda/emaila (pvz. buvo tuscias) per login
    user = await db.user.update({
      where: { id: user.id },
      data: { name: sName ?? user.name, email },
    });
  }

  // Tinginė migracija: senos nesifruotos API raktu reiksmes persifruojam DB.
  const keyFields = ["tmdbReadToken", "tmdbApiKey", "twitchClientId", "twitchClientSecret"] as const;
  const legacy = keyFields.filter((f) => user![f] && !isEncrypted(user![f]));
  if (legacy.length > 0) {
    try {
      const data: Record<string, string> = {};
      for (const f of legacy) data[f] = encryptSecret(user[f] as string);
      user = await db.user.update({ where: { id: user.id }, data });
    } catch (err) {
      console.warn("[current-user] API raktu persifruoti nepavyko:", err);
    }
  }

  return {
    id: user.id,
    userNumber: user.userNumber,
    isAdmin: user.isAdmin,
    email: user.email,
    name: user.name,
    tmdbReadToken: decryptSecret(user.tmdbReadToken),
    tmdbApiKey: decryptSecret(user.tmdbApiKey),
    twitchClientId: decryptSecret(user.twitchClientId),
    twitchClientSecret: decryptSecret(user.twitchClientSecret),
    allowAdult: user.allowAdult,
    followFeedSeenAt: user.followFeedSeenAt,
  };
});

// Patogus helperis: grazina userId arba neegzistuojanti raktą (kad uzklausa
// negrazintu nieko, kai vartotojas neprisijunges).
export async function currentUserIdOrNone(): Promise<string> {
  const u = await getCurrentUser();
  return u?.id ?? "__no_user__";
}

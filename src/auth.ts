import NextAuth from "next-auth";
import Authentik from "next-auth/providers/authentik";
import { db } from "@/lib/db";
import { REGISTRATION_CLOSED_PATH, REGISTRATION_OPEN } from "@/lib/links";

function parseCutoff(value: string | undefined) {
  if (!value) return null;
  const timestamp = Date.parse(value);
  if (
    !Number.isFinite(timestamp) ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ||
    new Date(value.slice(0, 10)).toISOString().slice(0, 10) !== value.slice(0, 10)
  ) {
    console.error("Ignoring invalid SESSIONS_VALID_AFTER. Expected an ISO-8601 timestamp with Z or a UTC offset.");
    return null;
  }
  return timestamp / 1000;
}

const sessionsValidAfter = parseCutoff(process.env.SESSIONS_VALID_AFTER);

// Prisijungimas per esama Authentik (auth.kondev.app) OIDC.
// Google login eina per Authentik. Admin = ADMIN_EMAIL (allowlist).
export const { handlers, signIn, signOut, auth } = NextAuth({
  // Veikia uz Caddy reverse proxy (media.kondev.app)
  trustHost: true,
  providers: [
    Authentik({
      issuer: process.env.AUTHENTIK_ISSUER,
      clientId: process.env.AUTHENTIK_CLIENT_ID,
      clientSecret: process.env.AUTHENTIK_CLIENT_SECRET,
    }),
  ],
  callbacks: {
    // Kol registracija uzdaryta, ileidziami tik jau turintys paskyra dienorastyje (ir adminas).
    async signIn({ profile }) {
      if (REGISTRATION_OPEN) return true;
      const key = profile?.email?.toLowerCase();
      if (!key) return REGISTRATION_CLOSED_PATH;
      if (key === (process.env.ADMIN_EMAIL || "").toLowerCase()) return true;
      const known = await db.user.findUnique({ where: { sub: key }, select: { id: true } });
      return known ? true : REGISTRATION_CLOSED_PATH;
    },
    // Pazymime admina pagal el. pasta; vardas: name -> preferred_username (Authentik username)
    async jwt({ token, profile }) {
      if (profile) {
        token.authTime = Math.floor(Date.now() / 1000);
      } else if (
        sessionsValidAfter !== null &&
        (typeof token.authTime !== "number" || token.authTime < sessionsValidAfter)
      ) {
        return null;
      }
      if (profile?.email) {
        token.email = profile.email;
      }
      const p = profile as { name?: string; preferred_username?: string } | undefined;
      const displayName = p?.name?.trim() || p?.preferred_username?.trim();
      if (displayName) {
        token.name = displayName;
      }
      token.isAdmin =
        !!token.email &&
        token.email.toLowerCase() === (process.env.ADMIN_EMAIL || "").toLowerCase();
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.isAdmin = Boolean(token.isAdmin);
        if (token.email) session.user.email = token.email as string;
        if (token.name) session.user.name = token.name as string;
      }
      return session;
    },
  },
});

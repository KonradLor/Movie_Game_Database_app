import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

// Senas adresas: „Profilis“ tapo „Nustatymais“ (LD4 E-6).
export default async function ProfileRedirect() {
  redirect({ href: "/nustatymai", locale: await getLocale() });
}

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

// Unikalus naršyklės pavadinimas kiekvienam puslapiui (NFR-03): „X · Medijų dienoraštis“.
export async function pageTitle(text: string): Promise<Metadata> {
  const t = await getTranslations("app");
  return { title: { absolute: `${text} · ${t("title")}` } };
}
export async function pageTitleKey(key: string): Promise<Metadata> {
  const t = await getTranslations();
  return pageTitle(t(key));
}

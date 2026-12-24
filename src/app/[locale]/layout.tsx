import type { Metadata } from "next";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { toTheme, THEME_COOKIE } from "@/lib/theme";
import TopBar from "@/components/TopBar";
import MobileGate from "@/components/MobileGate";
import Footer from "@/components/Footer";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return { title: t("title"), description: t("description") };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const theme = toTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html lang={locale} data-theme={theme === "default" ? undefined : theme}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <TopBar />
          <div id="turinys" tabIndex={-1} className="flex-1 pt-8 outline-none">
            {children}
          </div>
          <Footer />
          <MobileGate />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

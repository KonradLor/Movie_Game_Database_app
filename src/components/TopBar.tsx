import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import {
  getPendingIncomingCount,
  getUnreadRecommendationCount,
  getNewFollowingActivityCount,
} from "@/lib/friends";
import { signInAction } from "@/lib/auth-actions";
import { ENROLL_URL } from "@/lib/links";
import LanguageSwitcher from "./LanguageSwitcher";
import NavLinks, { type NavItem } from "./NavLinks";
import UserMenu from "./UserMenu";
import Icon from "./Icon";

export function Logo({ title }: { title: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-accent to-accent-2"
      />
      {title}
    </>
  );
}

// Meniu pagal žmogų: lankytojas mato tik jam prasmingas vietas (FR-02), prisijungęs -
// savo turinį ir, už brūkšnio, socialinę dalį. Veiksmai (atsitiktinis įrašas) - ne meniu.
export default async function TopBar() {
  const t = await getTranslations();
  const user = await getCurrentUser();

  let groups: NavItem[][];
  let newFeedback = 0;
  if (user) {
    const [requests, recs, activity, feedback] = await Promise.all([
      getPendingIncomingCount(user.id),
      getUnreadRecommendationCount(user.id),
      getNewFollowingActivityCount(user.id, user.followFeedSeenAt),
      user.isAdmin ? db.feedback.count({ where: { status: "NEW" } }) : 0,
    ]);
    newFeedback = feedback;
    const countLabel = t("nav.newCount");
    groups = [
      [
        { href: "/", label: t("nav.home") },
        { href: "/noriu", label: t("nav.watchlist") },
        { href: "/statistika", label: t("nav.stats") },
      ],
      [
        { href: "/draugai", label: t("nav.friends"), icon: "users", count: requests, countLabel },
        { href: "/rekomendacijos", label: t("nav.recommendations"), icon: "mail", count: recs, countLabel },
        { href: "/sekimas", label: t("nav.activity"), icon: "activity", count: activity, countLabel },
      ],
    ];
  } else {
    groups = [
      [
        { href: "/", label: t("nav.home") },
        { href: "/apie", label: t("nav.about") },
        { href: "/atsiliepimai", label: t("nav.feedback") },
      ],
    ];
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md">
      <a
        href="#turinys"
        className="btn btn-primary absolute left-4 top-2 z-50 -translate-y-20 focus:translate-y-0"
      >
        {t("nav.skip")}
      </a>
      {/* Siauresniame lange (planšetė) meniu nusileidžia į antrą eilutę, užrašai lieka */}
      <div className="container-v2 flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 py-2 xl:py-0">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-head text-lg font-bold">
          <Logo title={t("app.title")} />
        </Link>
        <div className="order-last w-full xl:order-none xl:ml-2 xl:w-auto">
          <NavLinks groups={groups} label={t("nav.main")} />
        </div>
        <div className="ml-auto flex items-center gap-1">
          {user && (
            <Link href="/prideti" className="btn btn-primary btn-sm mr-1">
              <Icon name="plus" /> {t("actions.add")}
            </Link>
          )}
          <LanguageSwitcher />
          {user ? (
            <UserMenu
              name={user.name || user.email || `#${user.userNumber}`}
              friendCode={user.userNumber}
              isAdmin={user.isAdmin}
              newFeedback={newFeedback}
            />
          ) : (
            <>
              <form action={signInAction}>
                <button type="submit" className="btn btn-secondary btn-sm">{t("nav.login")}</button>
              </form>
              <a href={ENROLL_URL} className="btn btn-primary btn-sm ml-1">{t("nav.register")}</a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

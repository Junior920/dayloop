import AccountDeletion from "@/components/AccountDeletion";
import AppNavigation from "@/components/AppNavigation";
import ClaimWalkIn from "@/components/ClaimWalkIn";
import Notifications from "@/components/Notifications";
import BranchStaff from "@/components/BranchStaff";
import Workday from "@/components/Workday";
import { InviteResult } from "@/components/WorkerInvite";
import Businesses from "@/components/Businesses";
import Credentials from "@/components/Credentials";
import SignOut from "@/components/SignOut";
import { ThemeButton } from "@/components/Theme";
import { client, currentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  ArrowRight,
  Bell,
  CalendarDays,
  Compass,
  House,
  Settings,
  ShieldCheck,
  Store,
  Ticket,
  UserRound,
  BriefcaseBusiness,
  ChevronRight,
} from "lucide-react";
import "./account-v1.css";

export const dynamic = "force-dynamic";

export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    shop?: string;
    staff?: string;
    invite?: string;
    work?: string;
    view?: string;
  }>;
}) {
  const user = await currentUser();

  if (!user) redirect("/sign-in");

  const params = await searchParams;

  if (params.work === "1") {
    return (
      <div id="home" className="workday">
        <Workday />
      </div>
    );
  }

  const db = await client();

  const roles = await db
    .from("branch_roles")
    .select("worker_id")
    .eq("user_id", user.id)
    .eq("role", "worker")
    .limit(1);

  const metadata = user.user_metadata;

  const name = [
    metadata.display_name,
    metadata.full_name,
    metadata.name,
  ].find(
    (value): value is string =>
      typeof value === "string" && value.trim().length > 0
  )?.trim();

  const firstName = name?.split(/\s+/)[0];

  const initials = name
    ? name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()
    : user.email?.slice(0, 2).toUpperCase() || "DL";

  const view = params.shop || params.staff || params.invite
    ? "business"
    : params.error?.startsWith("claim")
      ? "tickets"
      : ["business", "notifications", "tickets", "settings"].includes(
          params.view || ""
        )
        ? params.view
        : "overview";

  const navigation = [
    { label: "Overview", icon: House, href: "/account", active: view === "overview" },
    { label: "Explore", icon: Compass, href: "/discover", active: false },
    { label: "Bookings", icon: CalendarDays, href: "/bookings", active: false },
    { label: "Tickets", icon: Ticket, href: "/account?view=tickets", active: view === "tickets" },
    { label: "Business", icon: Store, href: "/account?view=business", active: view === "business" },
    { label: "Notifications", icon: Bell, href: "/account?view=notifications", active: view === "notifications" },
    { label: "Settings", icon: Settings, href: "/account?view=settings", active: view === "settings" },
  ];

  const mobileNav = [
    { label: "Home", icon: House, href: "/account", active: view === "overview" },
    { label: "Explore", icon: Compass, href: "/discover", active: false },
    { label: "Bookings", icon: CalendarDays, href: "/bookings", active: false },
    { label: "Tickets", icon: Ticket, href: "/account?view=tickets", active: view === "tickets" },
    { label: "Account", icon: UserRound, href: "/account?view=settings", active: view === "settings" },
  ];

  return (
    <div className="dl-account">
      <header className="dla-header">
        <Link href="/" className="dla-brand">
          <Image src="/icon.svg" alt="" width={36} height={36} />
          <span>Dayloop</span>
        </Link>

        <div className="dla-header-actions">
          <Link
            href="/account?view=notifications"
            className="dla-icon-button"
            aria-label="Notifications"
          >
            <Bell size={21} />
          </Link>

          <ThemeButton />

          <Link
            href="/account?view=settings"
            className="dla-avatar"
            aria-label="Account settings"
          >
            {initials}
          </Link>
        </div>
      </header>

      <div className="dla-layout">
        <aside className="dla-sidebar">
          <div className="dla-sidebar-profile">
            <span className="dla-avatar">{initials}</span>
            <div>
              <strong>{name || "Dayloop member"}</strong>
              <small>{user.email}</small>
            </div>
          </div>

          <nav aria-label="Account navigation">
            {navigation.map(({ label, icon: Icon, href, active }) => (
              <Link
                key={label}
                href={href}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={20} />
                <span>{label}</span>
                {active && <ChevronRight size={16} />}
              </Link>
            ))}
          </nav>

          <div className="dla-sidebar-footer">
            <SignOut />
          </div>
        </aside>

        <main className="dla-content">
          {params.error === "logout" && (
            <p role="alert">Could not sign out. Please try again.</p>
          )}

          {view === "overview" && (
            <>
              <section className="dla-welcome">
                <div>
                  <span className="dla-eyebrow">Your Dayloop account</span>
                  <h1>
                    Welcome{firstName ? `, ${firstName}` : ""}.
                  </h1>
                  <p>Make more time for what matters today.</p>
                  <span className="dla-connected">
                    <ShieldCheck size={17} />
                    Signed in securely
                  </span>
                </div>
                <div className="dla-welcome-art" aria-hidden="true">
                  <CalendarDays size={72} strokeWidth={1.2} />
                </div>
              </section>

              <div className="dla-section-heading">
                <h2>Make the most of your day</h2>
                <p>Choose how you want to use Dayloop.</p>
              </div>

              <div className="dla-mode-grid">
                <article className="dla-mode-card">
                  <span className="dla-feature-icon">
                    <Compass size={27} />
                  </span>
                  <h3>Personal</h3>
                  <p>Discover local businesses, book appointments and join queues from anywhere.</p>
                  <Link href="/discover" className="dla-primary">
                    Explore businesses <ArrowRight size={18} />
                  </Link>
                </article>

                <article className="dla-mode-card">
                  <span className="dla-feature-icon">
                    <Store size={27} />
                  </span>
                  <h3>Business</h3>
                  <p>Manage your business, organize your team and deliver a better customer experience.</p>
                  <Link href="/account?view=business" className="dla-secondary">
                    Business workspace <ArrowUpRight size={18} />
                  </Link>
                </article>
              </div>

              <div className="dla-section-heading">
                <h2>Quick access</h2>
              </div>

              <div className="dla-quick-grid">
                {[
                  { label: "My bookings", detail: "Manage your appointments", icon: CalendarDays, href: "/bookings" },
                  { label: "My tickets", detail: "Track or claim a ticket", icon: Ticket, href: "/account?view=tickets" },
                  { label: "Notifications", detail: "Stay up to date", icon: Bell, href: "/account?view=notifications" },
                  { label: "Account settings", detail: "Profile and security", icon: Settings, href: "/account?view=settings" },
                ].map(({ label, detail, icon: Icon, href }) => (
                  <Link key={label} href={href} className="dla-quick-card">
                    <span className="dla-feature-icon"><Icon size={21} /></span>
                    <span>
                      <strong>{label}</strong>
                      <small>{detail}</small>
                    </span>
                    <ChevronRight size={18} />
                  </Link>
                ))}
              </div>
            </>
          )}

          {view === "business" && (
            <>
              <div className="dla-page-heading">
                <h1>Business workspace</h1>
                <p>Manage your businesses and professional roles.</p>
              </div>

              <section className="dla-panel">
                <Businesses status={params.shop} />
              </section>

              <section className="dla-panel">
                <h2>Team and workplace</h2>
                <InviteResult staff={params.staff} invite={params.invite} />

                {roles.error && (
                  <p role="alert">Could not check worker access.</p>
                )}

                {!!roles.data?.length && (
                  <Link href="/account?work=1" className="dla-secondary">
                    <BriefcaseBusiness size={20} />
                    Open worker dashboard
                  </Link>
                )}

                <BranchStaff />
              </section>
            </>
          )}

          {view === "tickets" && (
            <>
              <div className="dla-page-heading">
                <h1>My tickets</h1>
                <p>Keep track of your place in the queue.</p>
              </div>

              <section className="dla-panel">
                <h2>Live queue</h2>
                <p>Check your active tickets and queue progress.</p>
                <Link href="/queue" className="dla-primary">
                  View live queue <ArrowRight size={18} />
                </Link>
                <ClaimWalkIn error={params.error} />
              </section>
            </>
          )}

          {view === "notifications" && (
            <>
              <div className="dla-page-heading">
                <h1>Notifications</h1>
                <p>Your updates, reminders and activity.</p>
              </div>

              <section className="dla-panel">
                <Notifications key={user.id} />
              </section>
            </>
          )}

          {view === "settings" && (
            <>
              <div className="dla-page-heading">
                <h1>Account settings</h1>
                <p>Manage your personal information and security.</p>
              </div>

              <section className="dla-panel">
                <h2>Personal information</h2>
                <div className="dla-profile-details">
                  <span className="dla-avatar">{initials}</span>
                  <div>
                    <strong>{name || "Dayloop member"}</strong>
                    <p>{user.email}</p>
                  </div>
                </div>
              </section>

              <section className="dla-panel">
                <h2>Password and security</h2>
                <p>Set or update the password for your Dayloop account.</p>
                <Credentials change />
              </section>

              <section className="dla-panel">
                <h2>Session</h2>
                <p>Sign out of Dayloop on this device.</p>
                <SignOut />
              </section>

              <AccountDeletion />
            </>
          )}

          <footer className="dla-footer">
            Dayloop &middot; Less waiting. More living.
          </footer>
        </main>
      </div>

      <AppNavigation />
    </div>
  );
}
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
import CustomerHeader from "@/components/CustomerHeader";
import { client, currentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Bell,
  CalendarDays,
  Compass,
  Settings,
  ShieldCheck,
  Store,
  Ticket,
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
      : ["business", "notifications", "tickets", "settings", "menu"].includes(
          params.view || ""
        )
        ? params.view
        : "overview";



  const roles = view === "business"
    ? await db
        .from("branch_roles")
        .select("worker_id")
        .eq("user_id", user.id)
        .eq("role", "worker")
        .limit(1)
    : { data: [], error: null };

  return (
    <div className="dl-account">
      <CustomerHeader name={name} email={user.email} />

      <div className="dla-layout">
        

        <main className="dla-content">
          {params.error === "logout" && (
            <p role="alert">Could not sign out. Please try again.</p>
          )}

          {view === "overview" && params.view !== "menu" && (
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
                <Link href="/account?view=menu" className="dla-hub-back">
                  Back to account
                </Link>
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
                <Link href="/account?view=menu" className="dla-hub-back">
                  Back to account
                </Link>
                <h1>Notifications</h1>
                <p>Your updates, reminders and activity.</p>
              </div>

              <section className="dla-panel">
                <Notifications key={user.id} />
              </section>
            </>
          )}

                    {params.view === "menu" && (
            <>
              <div className="dla-page-heading">
                <h1>My account</h1>
                <p>Manage your Dayloop experience.</p>
              </div>

              <section className="dla-panel dla-hub-profile">
                <span className="dla-avatar">{initials}</span>
                <div>
                  <h2>{name || "Dayloop member"}</h2>
                  <p>{user.email}</p>
                </div>
              </section>

              <section className="dla-panel dla-account-menu">
                {[
                  {
                    label: "Business workspace",
                    detail: "Manage businesses and professional roles",
                    icon: Store,
                    href: "/account?view=business",
                  },
                  {
                    label: "Notifications",
                    detail: "Updates, reminders and activity",
                    icon: Bell,
                    href: "/account?view=notifications",
                  },
                  {
                    label: "Profile and security",
                    detail: "Personal information and account settings",
                    icon: Settings,
                    href: "/account?view=settings",
                  },
                ].map(({ label, detail, icon: Icon, href }) => (
                  <Link
                    key={label}
                    href={href}
                    className="dla-account-menu-item"
                  >
                    <span className="dla-feature-icon">
                      <Icon size={22} />
                    </span>
                    <span className="dla-menu-copy">
                      <strong>{label}</strong>
                      <small>{detail}</small>
                    </span>
                    <ChevronRight size={18} />
                  </Link>
                ))}
              </section>

              <section className="dla-panel">
                <SignOut />
              </section>
            </>
          )}

          {view === "settings" && params.view !== "menu" && (
            <>
              <div className="dla-page-heading">
                <Link href="/account?view=menu" className="dla-hub-back">
                  Back to account
                </Link>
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
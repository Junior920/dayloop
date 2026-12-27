import { Suspense } from "react";
import AccountDeletion from "@/components/AccountDeletion";
import AppNavigation from "@/components/AppNavigation";
import ClaimWalkIn from "@/components/ClaimWalkIn";
import Notifications, { InboxBadge } from "@/components/Notifications";
import BranchStaff from "@/components/BranchStaff";
import Workday from "@/components/Workday";
import { InviteResult } from "@/components/WorkerInvite";
import Businesses from "@/components/Businesses";
import "@/components/visit-pass.css";
import Credentials from "@/components/Credentials";
import SignOut from "@/components/SignOut";
import CustomerHeader from "@/components/CustomerHeader";
import { client, currentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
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

async function VisitSnapshot({ userId }: { userId: string }) {
  const db = await client();
  const [appointments, queue] = await Promise.allSettled([
    db.from("appointments")
      .select("starts_at,summary,serving_at,checked_in_at")
      .eq("customer_id", userId)
      .is("customer_hidden_at", null)
      .eq("status", "confirmed")
      .or("ends_at.gt." + new Date().toISOString() + ",serving_at.not.is.null")
      .order("starts_at", { ascending: true })
      .limit(1),
    db.rpc("family_progress"),
  ]);

  const bookingOK = appointments.status === "fulfilled" && !appointments.value.error;
  const visit = bookingOK ? appointments.value.data?.[0] : null;
  const time = visit && new Date(visit.starts_at);
  const stamp = time && Number.isFinite(time.getTime())
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Accra", day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).format(time) + " GMT" : "";
  const business = visit?.summary?.split("·")[0]?.trim();
  const queueOK = queue.status === "fulfilled" && !queue.value.error &&
    Array.isArray(queue.value.data);
  const tickets: {status: string; ticket_no: number; summary?: string; ahead?: number | null}[] = queueOK ? queue.value.data : [];
  const active = tickets.filter(t => ["waiting","called","serving"].includes(t.status));
  const called = active.find(t => t.status === "called");
  const ticket = called ?? active.find(t => t.status === "serving") ?? active[0];
  const code = ticket ? "A" + String(ticket.ticket_no).padStart(3,"0") : "";
  const checked = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Accra",
  }).format(new Date());
  const status = ticket?.status === "called" ? "Called" :
    ticket?.status === "serving" ? "In service" : "Waiting";

  const bookingState = visit?.serving_at ? "In service" : visit?.checked_in_at ? "Checked in" : "Upcoming";
  const shopName = typeof ticket?.summary === "string" ? ticket.summary.split("·")[0].trim() : "";
  const ahead = ticket?.ahead;
  const position = ticket?.status === "waiting" && typeof ahead === "number" && ahead >= 0
    ? ahead === 0 ? "No one ahead" : ahead === 1 ? "1 person ahead" : ahead + " people ahead"
    : "";

  return (
    <section className="dlNow" aria-label="Your visits">
      <Link href={bookingOK && !visit ? "/bookings?history=past" : "/bookings"} className="v21Visit">
        <div className="v21Head">
          <span><CalendarDays size={18} aria-hidden />My bookings</span>
          {visit && <span className="v21Pill">{bookingState}</span>}
        </div>
        <strong>{visit ? business || "Your appointment" : bookingOK ? "No upcoming bookings" : "Bookings unavailable"}</strong>
        <div className="v21Detail">{visit ? stamp || "Time unavailable" :
          bookingOK ? "Your next appointment will appear here." : "Open your bookings to try again."}</div>
        <div className="v21Foot">
          <span>{visit ? "Manage booking" : bookingOK ? "Past bookings" : "Open bookings"}<ArrowRight size={16} aria-hidden /></span>
        </div>
      </Link>
      <Link href={queueOK && !ticket ? "/queue?view=history" : "/queue"} className="v21Visit" data-called={!!called}>
        <div className="v21Head">
          <span><Ticket size={18} aria-hidden />My tickets</span>
          {ticket && <span className="v21Pill">{called ? "Your turn" : status}</span>}
        </div>
        <strong>{ticket ? shopName || "Live queue" : queueOK ? "No active tickets" : "Tickets unavailable"}</strong>
        <div className="v21Detail">
          {ticket ? (
            <>
              <b>{code}</b>
              {position && <span>{position}</span>}
              {active.length > 1 && <span>{active.length} active tickets</span>}
            </>
          ) : queueOK ? "Your ticket will appear here when you join a queue." : "Open your tickets to try again."}
        </div>
        <div className="v21Foot">
          <span>{ticket ? "Track queue" : queueOK ? "Past tickets" : "Open tickets"}<ArrowRight size={16} aria-hidden /></span>
          {ticket && <span>As of {checked} GMT</span>}
        </div>
      </Link>
    </section>
  );
}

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
      <CustomerHeader
        name={name}
        email={user.email}
        badge={view !== "business" && (
          <Suspense key={user.id + "/" + view} fallback={null}>
            <InboxBadge />
          </Suspense>
        )}
      />

      <div className="dla-layout">
        

        <main className="dla-content" data-screen={view}>
          {params.error === "logout" && (
            <p role="alert">Could not sign out. Please try again.</p>
          )}

          {view === "overview" && params.view !== "menu" && (
            <>
              <section className="dla-welcome">
                <div>
                  
                  <h1>
                    Welcome{firstName ? `, ${firstName}` : ""}
                  </h1>
                  <p>Less waiting. More living.</p>
                  <span className="dla-connected">
                    <ShieldCheck size={17} />
                    Signed in securely
                  </span>
                </div>
                <div className="dla-welcome-art" aria-hidden="true">
                  <CalendarDays size={72} strokeWidth={1.2} />
                </div>
              </section>

              <Suspense fallback={
                <div className="dlNow" role="status" aria-label="Loading your visits">
                  <div className="dlNowPlaceholder" />
                  <div className="dlNowPlaceholder" />
                </div>
              }>
                <VisitSnapshot userId={user.id} />
              </Suspense>

              <Link href="/discover" className="dla-primary dlExploreAction">
                <Compass size={21} aria-hidden />
                Find a service
                <ArrowRight size={18} aria-hidden />
              </Link>

              <div className="dla-section-heading">
                <h2>Quick access</h2>
              </div>

              <div className="dla-quick-grid">
                {[
                  { label: "Business workspace", detail: "Manage your business or team", icon: Store, href: "/account?view=business" },
                  { label: "Claim a ticket", detail: "Add a walk-in ticket", icon: Ticket, href: "/account?view=tickets" },
                  { label: "Notifications", detail: "Booking and queue updates", icon: Bell, href: "/account?view=notifications" },
                  { label: "Account settings", detail: "Profile and security", icon: Settings, href: "/account?view=settings" },
                ].map(({ label, detail, icon: Icon, href }) => (
                  <Link key={label} href={href} className="dla-quick-card">
                    <span className="dla-feature-icon"><Icon size={21} /></span>
                    <span>
                      <strong>{label}</strong>
                      <span className="v21Hint">{detail}</span>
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
                <Link href="/account" className="dla-hub-back">Back to home</Link>
                <h1>Claim a ticket</h1>
                <p>Link a walk-in ticket to your account to follow your turn.</p>
              </div>

              <section className="dla-panel vpClaim">
                <ClaimWalkIn error={params.error} />
              </section>
              <nav className="vpShortcuts vpTicketLinks" aria-label="Your queue tickets">
                <Link href="/queue">
                  <Ticket size={19} aria-hidden /> Active tickets <ArrowRight size={17} aria-hidden />
                </Link>
                <Link href="/queue?view=history" prefetch={false}>
                  Past tickets <ArrowRight size={17} aria-hidden />
                </Link>
              </nav>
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

              <section className="dla-panel dlInboxPanel">
                <Suspense fallback={<p role="status">Loading notifications…</p>}>
                  <Notifications key={user.id} />
                </Suspense>
              </section>
            </>
          )}

          {params.view === "menu" && (
            <>
              <div className="dla-page-heading">
                <h1>My account</h1>
                <p>Find your visits, switch workspaces or update your settings.</p>
              </div>

              <section className="dla-panel dla-hub-profile">
                <span className="dla-avatar">{initials}</span>
                <div>
                  <h2>{name || "Dayloop member"}</h2>
                  <p>{user.email}</p>
                </div>
              </section>

              <nav className="v60Quick" aria-label="Your visits">
                <Link href="/bookings">
                  <CalendarDays size={21} aria-hidden="true" />
                  <span><strong>My bookings</strong><small>Appointments and history</small></span>
                  <ChevronRight size={17} aria-hidden="true" />
                </Link>
                <Link href="/queue">
                  <Ticket size={21} aria-hidden="true" />
                  <span><strong>My tickets</strong><small>Live queues and history</small></span>
                  <ChevronRight size={17} aria-hidden="true" />
                </Link>
              </nav>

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
                      <span className="v21Hint">{detail}</span>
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
                <p>Review your profile and manage how you sign in.</p>
                <nav className="v60Jump" aria-label="Settings shortcuts">
                  <a href="#password-security">Security</a>
                  <a href="#account-alerts">Notifications</a>
                  <a href="#account-session">Session</a>
                </nav>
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
                <h2 id="password-security">Password and security</h2>
                <p>Set or update the password for your Dayloop account.</p>
                <Credentials change />
              </section>

              <section className="dla-panel">
                <h2 id="account-alerts">Notifications</h2>
                <Link className="dnBtn dnSettings" href="/account?view=notifications">
                  <Bell size={18} aria-hidden="true" /> Inbox and preferences
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </section>

              <section className="dla-panel">
                <h2 id="account-session">Session</h2>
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

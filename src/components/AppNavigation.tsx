"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import {
  PanelLeft,
  House,
  Compass,
  CalendarDays,
  Ticket,
  UserRound,
  Bell,
  Store,
} from "lucide-react";

import "./liquid-glass.css";
import "./app-navigation.css";
import { useDock, useRail } from "./NavigationControls";

const tabs = [
  { label: "Home", href: "/account", icon: House },
  { label: "Explore", href: "/discover", icon: Compass },
  { label: "Bookings", href: "/bookings", icon: CalendarDays },
  { label: "Tickets", href: "/queue", icon: Ticket },
  { label: "Account", href: "/account?view=menu", icon: UserRound },
];


export default function AppNavigation({ loading = false }: { loading?: boolean } = {}) {
  const dock = useDock();
  const [mini, collapse] = useRail();
  const pathname = usePathname();
  const params = useSearchParams();
  const view = params.get("view");
  if (loading && (!["/bookings", "/queue", "/account"].includes(pathname) ||
      params.get("owner") === "1" || params.get("work") === "1")) return null;

  const business =
    pathname === "/account" &&
    (
      view === "business" ||
      params.has("shop") ||
      params.has("staff") ||
      params.has("invite")
    );

  const notifications =
    pathname === "/account" &&
    !business &&
    !params.get("error")?.startsWith("claim") &&
    view === "notifications";

  const ticketPage =
    pathname === "/queue" ||
    (
      pathname === "/account" &&
      !business &&
      (
        view === "tickets" ||
        params.get("error")?.startsWith("claim")
      )
    );

  const active =
    pathname === "/discover" ? 1 :
    pathname === "/bookings" ? 2 :
    ticketPage ? 3 :
    business || notifications ? 4 :
    pathname === "/account" &&
    (view === "menu" || view === "settings") ? 4 : 0;

  return (
    <>
      <aside className="dl-customer-sidebar" data-compact={mini}>
        <div className="dvBrand">
        <Link href="/account" className="dl-customer-brand">
          <Image
            src="/icon.svg"
            alt=""
            width={34}
            height={34}
          />
          <span>Dayloop</span>
        </Link>

          <button type="button" aria-expanded={!mini} onClick={() => collapse(!mini)}
            aria-label={mini ? "Expand sidebar" : "Collapse sidebar"}
            title={mini ? "Expand sidebar" : "Collapse sidebar"}>
            <PanelLeft size={19} aria-hidden />
          </button>
        </div>
        <span className="dl-customer-sidebar-label">
          PERSONAL
        </span>

        <nav aria-label="Desktop customer navigation">
          {tabs.map(({ label, href, icon: Icon }, index) => {
            const selected =
              active === index && !business && !notifications;

            return (
              <Link
                key={label} title={label} aria-label={label}
                href={href}
                aria-current={selected ? "page" : undefined}
              >
                <Icon
                  size={21}
                  strokeWidth={selected ? 2.2 : 1.8}
                />
                <span>{label}</span>
              </Link>
            );
          })}

          <Link
            href="/account?view=notifications" title="Notifications" aria-label="Notifications"
            aria-current={notifications ? "page" : undefined}
          >
            <Bell size={21} strokeWidth={1.8} />
            <span>Notifications</span>
          </Link>
        </nav>

        <div className="dl-customer-sidebar-bottom">
          <Link
            href="/account?view=business" title="Business workspace" aria-label="Business workspace"
            aria-current={business ? "page" : undefined}
          >
            <Store size={21} strokeWidth={1.8} />
            <span>Business workspace</span>
          </Link>
        </div>
      </aside>

      <nav
        {...dock} className="dl-glass-nav"
        aria-label="Customer navigation"
      >
        <span
          className="dl-glass-indicator"
          aria-hidden="true"
          style={{
            transform: `translateX(${active * 100}%)`,
          }}
        />

        {tabs.map(({ label, href, icon: Icon }, index) => (
          <Link
            key={label}
            href={href}
            aria-current={active === index ? "page" : undefined}
          >
            <Icon
              size={22}
              strokeWidth={active === index ? 2.4 : 1.8}
            />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

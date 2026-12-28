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
  Store,
} from "lucide-react";

import "./liquid-glass.css";
import "./app-navigation.css";
import { GlassDock, useRail } from "./NavigationControls";

const tabs = [
  { label: "Home", href: "/account", icon: House },
  { label: "Explore", href: "/discover", icon: Compass },
  { label: "Bookings", href: "/bookings", icon: CalendarDays },
  { label: "Tickets", href: "/queue", icon: Ticket },
  { label: "Account", href: "/account?view=menu", icon: UserRound },
];


export default function AppNavigation({ loading = false }: { loading?: boolean } = {}) {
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
        <nav aria-label="Desktop customer navigation">
          {tabs.slice(0, 4).map(({ label, href, icon: Icon }, index) => {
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
            href="/account?view=business" title="Business workspace" aria-label="Business workspace"
            aria-current={business ? "page" : undefined}
          >
            <Store size={21} strokeWidth={business ? 2.2 : 1.8} aria-hidden="true" />
            <span>Business workspace</span>
          </Link>
        </nav>

        <div className="dl-customer-sidebar-bottom">
          <Link
            href="/account?view=menu" title="My account" aria-label="My account"
            aria-current={active === 4 && !business ? "page" : undefined}
          >
            <UserRound size={21} strokeWidth={active === 4 && !business ? 2.2 : 1.8} aria-hidden="true" />
            <span>My account</span>
          </Link>
        </div>
      </aside>

      <GlassDock active={active} label="Customer navigation">
        {tabs.map(({ label, href, icon: Icon }, index) => (
          <Link
            draggable={false}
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
      </GlassDock>
    </>
  );
}

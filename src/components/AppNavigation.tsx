"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { House, Compass, CalendarDays, Ticket, UserRound } from "lucide-react";
import "./app-navigation.css";

const tabs = [
  { label: "Home", href: "/account", icon: House },
  { label: "Explore", href: "/discover", icon: Compass },
  { label: "Bookings", href: "/bookings", icon: CalendarDays },
  { label: "Tickets", href: "/queue", icon: Ticket },
  { label: "Account", href: "/account?view=settings", icon: UserRound },
];

export default function AppNavigation() {
  const pathname = usePathname();
  const params = useSearchParams();
  const view = params.get("view");

  const active =
    pathname === "/discover" ? 1 :
    pathname === "/bookings" ? 2 :
    pathname === "/queue" || view === "tickets" ? 3 :
    pathname === "/account" && (
      view || params.has("shop") ||
      params.has("staff") || params.has("invite")
    ) ? 4 : 0;

  return (
    <nav className="dl-glass-nav" aria-label="Customer navigation">
      <span
        className="dl-glass-indicator"
        aria-hidden="true"
        style={{ transform: `translateX(${active * 100}%)` }}
      />
      {tabs.map(({ label, href, icon: Icon }, index) => (
        <Link
          key={label}
          href={href}
          aria-current={active === index ? "page" : undefined}
        >
          <Icon size={22} strokeWidth={active === index ? 2.4 : 1.8} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

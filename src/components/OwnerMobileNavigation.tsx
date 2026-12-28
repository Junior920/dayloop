"use client";

import Link from "next/link";
import "./liquid-glass.css";
import { GlassDock } from "./NavigationControls";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  Ticket,
  UsersRound,
  Menu,
  Settings,
  MapPin,
  Scissors,
  Bell,
  CreditCard,

  Compass,
  ChevronRight,
  Check,
  X,
} from "lucide-react";
import "./owner-mobile-navigation.css";

export default function OwnerMobileNavigation({
  shop,
  view,
}: {
  shop: string;
  view: string;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const url = (key: string) =>
    "/dashboard?shop=" + encodeURIComponent(shop) + "&view=" + key;

  const tabs = [
    { label: "Home", key: "overview", href: url("overview"), icon: LayoutDashboard },
    { label: "Bookings", key: "bookings", href: url("bookings"), icon: CalendarDays },
    { label: "Queue", key: "queue", href: url("queue"), icon: Ticket },
    { label: "Team", key: "workers", href: url("workers"), icon: UsersRound },
  ];

  const links = [
    { label: "Business settings", href: url("profile"), icon: Settings },
    { label: "Branches", href: url("branches"), icon: MapPin },
    { label: "Services and pricing", href: url("services"), icon: Scissors },
    { label: "Subscription", href: url("subscription"), icon: CreditCard },
    { label: "Notifications", href: url("notifications"), icon: Bell },
    { label: "Customer mode", href: "/account", icon: Compass },
  ];

  const moreActive = !tabs.some((tab) => tab.key === view);

  function closeMenu() {
    dialog.current?.close();
    setOpen(false);
  }

  function openMenu() {
    dialog.current?.showModal();
    setOpen(true);
  }

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const change = () => {
      if (media.matches) {
        dialog.current?.close();
        setOpen(false);
      }
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);

  return (
    <>
      <GlassDock active={open || moreActive ? 4 : tabs.findIndex(tab => tab.key === view)} label="Business navigation" onMore={openMenu}>
        {tabs.map(({ label, key, href, icon: Icon }) => (
          <Link
            draggable={false}
            key={key}
            href={href}
            aria-current={view === key ? "page" : undefined}
          >
            <Icon size={22} strokeWidth={view === key ? 2.4 : 1.8} />
            <span>{label}</span>
          </Link>
        ))}

        <button
          type="button"
          aria-controls="dl-workspace-menu"
          aria-label="More business options"
          aria-expanded={open}
          aria-haspopup="dialog"
          data-active={moreActive || open}
          onClick={openMenu}
        >
          <Menu size={22} />
          <span>More</span>
        </button>
      </GlassDock>

      <dialog
        id="dl-workspace-menu"
        ref={dialog}
        className="dl-owner-sheet"
        aria-labelledby="owner-menu-title"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenu();
        }}
      >
        <div className="dl-owner-sheet-content">
          <div className="dl-owner-sheet-handle" aria-hidden="true" />

          <div className="dl-owner-sheet-header">
            <strong id="owner-menu-title">Business workspace</strong>
            <button
              type="button"
              aria-label="Close menu"
              onClick={closeMenu}
            >
              <X size={21} />
            </button>
          </div>

          {links.map(({ label, href, icon: Icon }) => (
            <Link key={label} href={href} onClick={closeMenu}
              aria-current={href === url(view) ? "page" : undefined}>
              <Icon size={21} />
              <span>{label}</span>
              {href === url(view) ? <Check size={19} aria-hidden /> : <ChevronRight size={17} aria-hidden />}
            </Link>
          ))}
        </div>
      </dialog>
    </>
  );
}

"use client";
import { CalendarDays } from "lucide-react";

import "./business-settings.css";
import "./workspace-polish.css";
import OwnerMobileNavigation from "./OwnerMobileNavigation";
import { CreditCard } from "lucide-react";
import { Ticket } from "lucide-react";
import { useTheme } from "@/components/Theme";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import {
  LayoutDashboard,
  Store,
  MapPin,
  Scissors,
  PanelLeft,
  Moon,
  Sun,
  UserRound,
  ArrowUpRight,
  CirclePause,
  UsersRound,
  PencilLine,
} from "lucide-react";

const tabs = [
  ["overview", "Overview", LayoutDashboard],
  ["bookings", "Bookings", CalendarDays],
  ["profile", "Settings", Store],
  ["branches", "Branches", MapPin],
  ["services", "Services", Scissors],
  ["workers", "Workers", UsersRound],
  ["queue", "Live queue", Ticket],
  ["subscription", "Subscription", CreditCard],
] as const;

type Props = {
  suspended: boolean;
  suspensionEnd: string | null;
  accessUnknown: boolean;

  shop: {
    id: string;
    name: string;
    category: string | null;

    branches: {
      id: string;
      name: string;

      services: {
        active: boolean;
        price_pesewas: number;
      }[];
    }[];
  };

  shops: {
    id: string;
    name: string;
  }[];

  view: string;
  cover?: string;
  logo?: string;
  children: ReactNode;
};

export default function OwnerPanel({
  shop,
  shops,
  view,
  cover,
  logo,
  children,
  suspended,
  suspensionEnd,
  accessUnknown,
}: Props) {
  const [mini, collapse] = useState(false);
  const [dark, theme] = useTheme();

  const router = useRouter();

  const url = (key: string) => "/dashboard?shop=" + shop.id + "&view=" + key;

  const rows = shop.branches.flatMap((branch) => branch.services);

  const count = rows.filter((service) => service.active).length;

  const stats = [
    ["Branches", shop.branches.length, MapPin, "branches"],
    ["Active services", count, Scissors, "services"],
    ["Paused services", rows.length - count, CirclePause, "services"],
  ] as const;

  const card =
    "rounded-2xl border " +
    (dark ? "bg-[#18233E] border-white/10" : "bg-[#F8FAFC] border-black/10");

  return (
    <div
      id="home"
      className={"owner dl-owner flex flex-col md:flex-row " + (dark ? "dark" : "")}
    >
      {/* SIDEBAR */}

      <aside data-compact={mini}
        className={
          "shrink-0 bg-[#141412] text-[#FFFFFF] transition-all " +
          (mini ? "md:w-20" : "md:w-56")
        }
      >
        <div className="md:sticky md:top-0 md:h-dvh flex flex-col p-3">
          <div className="flex items-center justify-between p-2 mb-2 md:mb-9">
            <Link href="/" className={"logo " + (mini ? "md:hidden" : "")}>
              <Image
                src="/icon.svg"
                width={30}
                height={30}
                unoptimized
                alt=""
              />
              Dayloop
            </Link>

            <button
              className="hidden md:flex p-2"
              aria-label={mini ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!mini}
              onClick={() => collapse(!mini)}
            >
              <PanelLeft size={19} />
            </button>

            <Link href="/account" className="md:hidden" aria-label="My account">
              <UserRound />
            </Link>
          </div>

          {!mini && (
            <div className="hidden md:flex text-xs tracking-widest text-stone-400 px-4 mb-4">
              WORKSPACE
            </div>
          )}

          {/* NAVIGATION */}

          <div className="grid grid-cols-3 md:grid-cols-1 gap-1">
            {tabs.map(([key, label, Icon]) => (
              <Link
                key={key}
                href={url(key)}
                aria-label={label}
                title={label}
                aria-current={view === key ? "page" : undefined}
                className="
                  flex flex-col md:flex-row
                  gap-3 items-center
                  rounded-xl md:px-4 py-3
                  text-xs md:text-sm
                  text-stone-300
                  hover:bg-white/10
                  aria-[current=page]:bg-[#B9165D]
                  aria-[current=page]:text-white
                "
              >
                <Icon size={19} />

                <span className={mini ? "md:hidden" : ""}>{label}</span>
              </Link>
            ))}
          </div>

          <Link
            href="/account"
            aria-label="My account"
            title="My account"
            className="
              mt-auto hidden md:flex
              gap-3 items-center p-4
              border-t border-white/15
              text-sm
            "
          >
            <UserRound size={19} />

            <span hidden={mini}>My account</span>
          </Link>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main
        className="
          mx-auto w-full max-w-6xl
          min-w-0 px-4 sm:px-8 pb-10
        "
      >
        {/* TOP BAR */}

        <Link
          href="/discover"
          className="
            mt-4 inline-block
            text-sm font-bold
            text-[var(--accent)]
          "
        >
          Customer mode →
        </Link>

        <div className="flex gap-3 items-center justify-between py-5">
          <b className="text-xl tracking-tight">
            {tabs.find((tab) => tab[0] === view)?.[1]}
          </b>

          {shops.length > 1 && (
            <select
              aria-label="Current business"
              value={shop.id}
              style={{
                maxWidth: "45%",
                minWidth: 0,
                margin: 0,
                padding: 8,
              }}
              onChange={(event) =>
                router.push("/dashboard?shop=" + encodeURIComponent(event.target.value) + "&view=" + view)
              }
            >
              {shops.map((business) => (
                <option key={business.id} value={business.id}>
                  {business.name}
                </option>
              ))}
            </select>
          )}

          <button
            aria-label="Dark mode"
            aria-pressed={dark}
            className={card + " p-3"}
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        {/* BUSINESS SUSPENSION WARNING */}

        {suspended && (
          <section
            role="alert"
            className="
      mb-6 rounded-2xl
      border border-red-500/30
      bg-red-500/5 p-5
    "
          >
            <div className="flex items-center gap-3">
              <span
                className="
          inline-block h-3 w-3
          shrink-0 rounded-full
          bg-red-600
        "
              />

              <strong className="text-lg">Business suspended</strong>
            </div>

            <p className="mt-3 text-sm leading-6">
              {shop.name} has been suspended by Dayloop. Your business is
              currently hidden from customers. New appointments and queue
              entries are unavailable across all branches.
            </p>

            <div
              className="
        mt-4 rounded-xl
        border border-red-500/20
        p-4 text-sm
      "
            >
              <strong>Suspension duration</strong>

              <p className="mt-2">
                {suspensionEnd
                  ? `Access will be restored automatically on ${suspensionEnd} GMT.`
                  : "This suspension remains in effect until Dayloop restores access."}
              </p>
            </div>

            <p className="mt-4 text-sm leading-6">
              You can still access your dashboard, existing records and
              subscription information.
            </p>

            <p className="mt-3 text-sm font-semibold">
              Contact Dayloop support if you believe this suspension is a
              mistake.
            </p>

            <button
              type="button"
              className="btn outline mt-4"
              onClick={() => router.refresh()}
            >
              Check access again
            </button>
          </section>
        )}

        {/* ACCESS VERIFICATION FAILURE */}

        {accessUnknown && (
          <section
            role="alert"
            className="
      mb-6 rounded-2xl
      border border-amber-500/30
      bg-amber-500/5 p-5
    "
          >
            <strong>Unable to verify business access</strong>

            <p className="mt-2 text-sm">
              Some business controls are temporarily unavailable.
            </p>

            <button
              type="button"
              className="btn outline mt-4"
              onClick={() => router.refresh()}
            >
              Retry
            </button>
          </section>
        )}

        <div key={shop.id + view} className="owner-view">
          {view === "overview" && (
            <>
              {/* BUSINESS COVER */}

              <div
                className="
                  relative overflow-hidden
                  rounded-2xl bg-stone-900
                  text-white
                "
              >
                {cover && (
                  <Image
                    src={cover}
                    unoptimized
                    fill
                    alt=""
                    className="
                      object-cover
                      object-[65%_center]
                    "
                  />
                )}

                <div
                  className="
                    relative bg-linear-to-r
                    from-black/90
                    via-black/55
                    to-black/10
                    p-6 sm:p-8
                  "
                >
                  <div className="flex items-center gap-3">
                    {logo && (
                      <Image
                        src={logo}
                        width={52}
                        height={52}
                        unoptimized
                        alt=""
                        className="
                          rounded-xl
                          border border-white/30
                        "
                      />
                    )}

                    <span className="text-sm">
                      {shop.category || "Business profile"}
                    </span>
                  </div>

                  <h1
                    style={{
                      fontSize: "clamp(30px,4vw,48px)",
                      margin: "18px 0",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {shop.name}
                  </h1>

                  <div
                    className="
                      flex flex-wrap
                      items-center gap-4
                      text-sm
                    "
                  >
                    <a
                      href={url("bookings")}
                      className="
                        flex items-center gap-2
                        rounded-full bg-white/15
                        px-4 py-2
                        hover:bg-white/25
  "
                    >
                      Manage bookings
                    </a>

                    <Link
                      href={url("profile")}
                      className="
                        flex items-center gap-2
                        rounded-full bg-white/15
                        px-4 py-2
                        hover:bg-white/25
                      "
                    >
                      <PencilLine size={15} />
                      Edit profile
                    </Link>
                  </div>
                </div>
              </div>

              {/* STATISTICS */}

              <div className="grid sm:grid-cols-3 gap-3 my-5">
                {stats.map(([label, value, Icon, target]) => (
                  <Link
                    key={label}
                    href={url(target)}
                    className={
                      card +
                      " flex items-center gap-3 p-4 sm:p-5 transition-transform hover:-translate-y-1"
                    }
                  >
                    <span
                      className="
                          rounded-xl
                          bg-[var(--soft)]
                          p-3
                          text-[var(--accent)]
                        "
                    >
                      <Icon size={20} />
                    </span>

                    <div
                      className="
                          flex flex-1
                          items-center
                          justify-between
                          sm:items-start
                          sm:flex-col
                          gap-1
                        "
                    >
                      <span
                        className="
                            text-sm
                            text-[var(--muted)]
                          "
                      >
                        {label}
                      </span>

                      <strong className="text-3xl">{value}</strong>
                    </div>
                  </Link>
                ))}
              </div>

              {/* BRANCH SUMMARY */}

              <div className={card + " p-5 sm:p-6"}>
                <div
                  className="
                    flex flex-wrap
                    justify-between
                    items-center gap-3 mb-5
                  "
                >
                  <strong className="text-xl tracking-tight">
                    Branch summary
                  </strong>

                  <Link
                    href={url("branches")}
                    className="
                      flex items-center gap-1
                      text-sm
                      text-[var(--accent)]
                    "
                  >
                    Manage branches
                    <ArrowUpRight size={16} />
                  </Link>
                </div>

                <table className="w-full table-fixed text-left text-sm">
                  <thead className="text-[var(--muted)]">
                    <tr>
                      <th className="w-2/5 pb-3">Branch</th>

                      <th className="pb-3 text-center">Active services</th>

                      <th className="pb-3 text-right">From</th>
                    </tr>
                  </thead>

                  <tbody>
                    {shop.branches.map((branch) => {
                      const prices = branch.services
                        .filter((service) => service.active)
                        .map((service) => service.price_pesewas);

                      return (
                        <tr
                          key={branch.id}
                          className="
                            border-t
                            border-stone-400/30
                          "
                        >
                          <td className="py-4 wrap-anywhere">{branch.name}</td>

                          <td className="text-center">{prices.length}</td>

                          <td className="text-right wrap-anywhere">
                            {prices.length
                              ? "GH₵" + (Math.min(...prices) / 100).toFixed(2)
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {children}
        </div>
      </main>
      <OwnerMobileNavigation shop={shop.id} view={view} />
    </div>
  );
}

"use client";
import { CalendarDays } from "lucide-react";

import "./business-settings.css";
import "./workspace-polish.css";
import { useRail } from "./NavigationControls";
import OwnerMobileNavigation from "./OwnerMobileNavigation";
import { CreditCard } from "lucide-react";
import { Ticket } from "lucide-react";
import { useTheme } from "@/components/Theme";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode } from "react";

import {
  Bell,
  LayoutDashboard,
  Store,
  MapPin,
  Scissors,
  PanelLeft,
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
  ["notifications", "Notifications", Bell],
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
  topBar: ReactNode;
  children: ReactNode;
};

export default function OwnerPanel({
  shop,
  shops,
  view,
  cover,
  logo,
  topBar,
  children,
  suspended,
  suspensionEnd,
  accessUnknown,
}: Props) {
  const [mini, collapse] = useRail();
  const [dark] = useTheme();

  const router = useRouter();

  const url = (key: string) => "/dashboard?shop=" + shop.id + "&view=" + key;

  const rows = shop.branches.flatMap((branch) => branch.services);

  const count = rows.filter((service) => service.active).length;

  const stats = [
    ["Branches", shop.branches.length, MapPin, "branches"],
    ["Active services", count, Scissors, "services&availability=active"],
    ["Paused services", rows.length - count, CirclePause, "services&availability=paused"],
  ] as const;

  const card =
    "rounded-2xl border " +
    (dark ? "bg-[#18233E] border-white/10" : "bg-[#F8FAFC] border-black/10");

  return (
    <div
      id="home"
      className={"owner dl-owner flex flex-col lg:flex-row " + (dark ? "dark" : "")}
    >
      {/* SIDEBAR */}

      <aside data-compact={mini}
        className={
          "shrink-0 bg-[#141412] text-[#FFFFFF] transition-all " +
          (mini ? "lg:w-20" : "lg:w-56")
        }
      >
        <div className="lg:sticky lg:top-0 lg:h-dvh flex flex-col p-3">
          <div className="flex items-center justify-between p-2 mb-2 lg:mb-9">
            <Link href={url("overview")} className={"logo " + (mini ? "lg:hidden" : "")}>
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
              className="hidden lg:flex p-2"
              aria-label={mini ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!mini}
              onClick={() => collapse(!mini)}
            >
              <PanelLeft size={19} />
            </button>

          </div>

          {!mini && (
            <div className="hidden lg:flex text-xs tracking-widest text-stone-400 px-4 mb-4">
              WORKSPACE
            </div>
          )}

          {/* NAVIGATION */}

          <div className="grid grid-cols-3 lg:grid-cols-1 gap-1">
            {tabs.map(([key, label, Icon]) => (
              <Link
                key={key}
                href={url(key)}
                aria-label={label}
                title={label}
                aria-current={view === key ? "page" : undefined}
                className="
                  flex flex-col lg:flex-row
                  gap-3 items-center
                  rounded-xl lg:px-4 py-3
                  text-xs lg:text-sm
                  text-stone-300
                  hover:bg-white/10
                  aria-[current=page]:bg-[#B9165D]
                  aria-[current=page]:text-white
                "
              >
                <Icon size={19} />

                <span className={mini ? "lg:hidden" : ""}>{label}</span>
              </Link>
            ))}
          </div>

          <Link
            href="/account"
            aria-label="Customer mode"
            title="Customer mode"
            className="
              mt-auto hidden lg:flex
              gap-3 items-center p-4
              border-t border-white/15
              text-sm
            "
          >
            <UserRound size={19} />

            <span hidden={mini}>Customer mode</span>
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
        {topBar}

        <div className="d70ViewTitle">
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
                  v80Hero relative overflow-hidden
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
                    <Link
                      href={url("bookings")}
                      className="
                        flex items-center gap-2
                        rounded-full bg-white/15
                        px-4 py-2
                        hover:bg-white/25
  "
                    >
                      Manage bookings
                    </Link>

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

              <nav className="v80Numbers" aria-label="Business summary">
                {stats.map(([label, value, Icon, target]) => (
                  <Link key={label} href={url(target)}>
                    <span><Icon size={18} aria-hidden="true" /></span>
                    <strong>{value}</strong>
                    <span>{label}</span>
                  </Link>
                ))}
              </nav>

              {/* BRANCH SUMMARY */}

              <div className={card + " v80Branches p-5 sm:p-6"}>
                <div
                  className="
                    flex flex-wrap
                    justify-between
                    items-center gap-3 mb-5
                  "
                >
                  <strong className="text-xl tracking-tight">
                    Services by branch
                  </strong>

                </div>

                {shop.branches.length === 0 ? (
                  <p className="w29Hint">Use Branches to add your first location.</p>
                ) : (
                  <ul className="w29Branches">
                    {shop.branches.map(branch => {
                      const prices = branch.services.filter(service => service.active)
                        .map(service => service.price_pesewas);
                      return (
                        <li key={branch.id}>
                          <Link href={url("services") + "#services-" + branch.id}>
                            <strong>{branch.name}</strong>
                            <span>{prices.length === 0 ? "No active services" :
                              prices.length + (prices.length === 1 ? " active service" : " active services")}</span>
                            <b>{prices.length ? "From GH₵" + (Math.min(...prices) / 100).toFixed(2) : "Set up services"}
                              <ArrowUpRight size={17} aria-hidden="true" />
                            </b>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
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

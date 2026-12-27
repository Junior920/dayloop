import Image from "next/image";
import Link from "next/link";
import { Bell } from "lucide-react";
import { ThemeButton } from "@/components/Theme";

import "./customer-header.css";
import "./dayloop-shell.css";

type Props = {
  homeHref?: string;
  workspace?: string;
  badge?: React.ReactNode;
  name?: string | null;
  email?: string | null;
};

export default function CustomerHeader({ name, email, badge, homeHref = "/account", workspace }: Props) {
  const displayName =
    name?.trim() || email?.split("@")[0] || "Customer";

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return (
    <header className="dl-customer-header">
      <div className="dl-customer-header-inner">
        <Link
          href={homeHref}
          className="dl-customer-header-brand"
          aria-label={workspace ? "Dayloop workspace home" : "Dayloop home"}
        >
          <Image
            src="/icon.svg"
            alt=""
            width={34}
            height={34}
          />
          <span>Dayloop</span>
        </Link>

        {workspace && <strong className="d70BusinessName">{workspace}</strong>}
        <div className="dl-customer-header-actions">
          <Link
            href="/account?view=notifications"
            className="dl-customer-header-icon"
            title="Notifications"
          >
            <Bell size={20} strokeWidth={1.8} aria-hidden="true" />
            <span className="sr-only">Notifications </span>
            {badge}
          </Link>

          <ThemeButton />

          <Link
            href="/account?view=menu"
            className="dl-customer-header-avatar"
            aria-label="My account"
          >
            {initials}
          </Link>
        </div>
      </div>
    </header>
  );
}

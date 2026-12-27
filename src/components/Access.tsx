import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Ticket,
} from "lucide-react";
import { ThemeButton } from "@/components/Theme";
import "./access.css";
import "./auth-v1.css";
import "./access-polish.css";

export default function Access({
  children,
  authentication = false,
}: {
  children: React.ReactNode;
  authentication?: boolean;
}) {
  if (!authentication) {
    return (
      <main id="home" className="access">
        <div className="wrap">
          <Link className="logo" href="/">
            <Image src="/icon.svg" alt="" width={35} height={35} unoptimized />
            Dayloop
          </Link>
          <div className="accessGrid">
            <div>
              <small>DAYLOOP / ACCOUNT</small>
              <h1>
                Keep your place.
                <br />
                <em>Keep your day.</em>
              </h1>
              <Link href="/">Back to home</Link>
            </div>
            <section>{children}</section>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="dl-auth">
      <aside className="dl-auth-brand">
        <Link href="/" className="dl-auth-logo">
          <svg viewBox="0 0 50 50" aria-hidden="true">
            <path
              d="M7 31V6H24A19 19 0 1 1 24 44H16A10 10 0 1 1 26 34V21"
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Dayloop
        </Link>

        <div className="dl-auth-brand-content">
          <h1>Less waiting.<br />More living.</h1>
          <p>
            Book an appointment or join a queue from anywhere.
            Follow your turn as the line moves.
          </p>

          <div className="dl-auth-preview">
            <div className="dl-auth-preview-header">
              <Ticket size={21} />
              <span>Sample queue ticket</span>
              <ArrowUpRight size={18} />
            </div>

            <strong className="dl-auth-ticket">A025</strong>

            <div className="dl-auth-preview-meta">
              <div>
                <span>People ahead</span>
                <strong>2</strong>
              </div>
              <div>
                <span>Estimated wait</span>
                <strong>20 min</strong>
              </div>
            </div>

            <div className="dl-auth-progress">
              <span />
            </div>

            <div className="dl-auth-preview-status">
              <Clock3 size={16} />
              You&apos;re getting closer to your turn.
            </div>
          </div>

          <div className="dl-auth-preview-caption">
            <CalendarDays size={16} />
            Prefer a set time? Book ahead.
          </div>
        </div>

        <footer>Dayloop</footer>
      </aside>

      <section className="dl-auth-main">
        <header className="dl-auth-header">
          <Link href="/" className="dl-auth-back">
            <ArrowLeft size={18} />
            Back to home
          </Link>
          <ThemeButton />
        </header>

        <div className="dl-auth-form-area">
          {children}
        </div>

        <footer className="dl-auth-footer">
          <Link href="/discover">Explore services</Link>
        </footer>
      </section>
    </main>
  );
}

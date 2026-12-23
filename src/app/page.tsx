"use client";
import LandingFAQ from "@/components/LandingFAQ";
import FoundingPartners from "@/components/FoundingPartners";
import BusinessOnboarding from "@/components/BusinessOnboarding";
import { Users, Clock3, ChartNoAxesCombined } from "lucide-react";
import ValueComparison from "@/components/ValueComparison";
import TiltExperience from "@/components/TiltExperience";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { motion, useReducedMotion } from "motion/react";
import { useTheme } from "@/components/Theme";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Menu,
  X,
  Sun,
  Moon,
} from "lucide-react";
import { Booking, type Mode } from "@/components/Booking";
import Image from "next/image";
import HeroPhotography from "@/components/HeroPhotography";
import BusinessExperience from "@/components/BusinessExperience";
import ScrollExperience from "@/components/ScrollExperience";
import CinematicClosing from "@/components/CinematicClosing";
import SupportSection from "@/components/SupportSection";
import ScrollStory from "@/components/ScrollStory";
import "./premium-home.css";
import "./motion-v2.css";

function Logo() {
  return (
    <a className="logo" href="#home">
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
    </a>
  );
}
export default function Home() {
  const [open, setOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const [dark, theme] = useTheme();
  const [demo, setDemo] = useState<{ mode: Mode; shopIndex: number } | null>(
    null,
  );
  function launch(mode: Mode = "queue", shopIndex = 0) {
    setOpen(false);
    setDemo({ mode, shopIndex });
  }
  return (
    <div id="home" className={dark ? "dark" : ""}>
      <ScrollExperience />
<TiltExperience />
      <header>
        <div className="wrap nav">
          <Logo />
          <nav
            className={open ? "expanded" : ""}
            onClick={() => setOpen(false)}
          >
            <a href="#how">How it works</a>
            <a href="#explore">Explore services</a>
            <a href="#business">For businesses</a>
            <a href="#support">Help &amp; Support</a>
          </nav>
          <div className="tools">
            <button
              className="toggle"
              aria-label="Dark mode"
              aria-pressed={dark}
              onClick={() => theme(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <Link href="/sign-in" className="btn solid">
              Sign in <ArrowUpRight />
            </Link>
            <button
              className="mobile"
              aria-label="Menu"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="wrap hero">
          <div className="intro dl-v3-intro">
  <h1>
    Less waiting.
    <br />
    <em>More living.</em>
  </h1>

  <p>
    Book appointments, join queues remotely and know
    when it&apos;s your turn. A simpler way to connect with
    local businesses and make the most of your day.
  </p>

  <div className="actions dl-v3-actions">
    <Link href="/discover" className="btn accent">
      Find a business <ArrowRight />
    </Link>

    <Link href="/sign-in" className="btn outline">
      List your business <ArrowUpRight />
    </Link>
  </div>

  <button
    type="button"
    className="dl-v3-demo-link"
    onClick={() => launch("appointment")}
  >
    <span className="dl-v3-play" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M10 8L16 12L10 16V8Z"
          fill="currentColor"
        />
      </svg>
    </span>

    See Dayloop in action
  </button>

  <p className="dl-v3-reassurance">
    No account needed to explore businesses.
  </p>
</div>
<div className="dl-photo-hero dl-product-hero-container">
            <HeroPhotography />
          </div>
        </section>
        <ValueComparison />
<ScrollStory />
        <section id="explore" className="wrap block dl-editorial-section">
  <motion.div
    className="dl-editorial-heading"
    initial={reducedMotion ? false : { opacity: 0, y: 30 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.2 }}
    transition={{
      duration: reducedMotion ? 0 : 0.8,
      ease: [0.22, 1, 0.36, 1],
    }}
  >
    <div>
      <h2>
        Find your next<br />
        <em>experience.</em>
      </h2>
      <p>
        From everyday essentials to moments of self-care.
        Discover local services that fit your life.
      </p>
    </div>

    <Link href="/discover" className="dl-editorial-link">
      Explore all services <ArrowUpRight />
    </Link>
  </motion.div>

  <div className="dl-editorial-grid">
    {([
      [
        "Barbershops",
        "A fresh look, without the wait.",
        "barber",
        "category-barber",
      ],
      [
        "Beauty salons",
        "Make time for yourself.",
        "salon",
        "category-beauty",
      ],
      [
        "Wellness",
        "Relax, recharge and reset.",
        "wellness",
        "category-wellness",
      ],
      [
        "Local services",
        "Discover something closer to home.",
        "",
        "category-local",
      ],
    ] as const).map(([title, description, query, photo], index) => (
      <motion.article
        key={title}
        className={`dl-editorial-card dl-editorial-card-${index + 1}`}
        initial={
          reducedMotion
            ? false
            : { opacity: 0, y: 35 }
        }
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{
          duration: reducedMotion ? 0 : 0.8,
          delay: reducedMotion ? 0 : index * 0.08,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <Link
          href={
            query
              ? "/discover?q=" + encodeURIComponent(query)
              : "/discover"
          }
          className="dl-editorial-card-link"
        >
          <div className="dl-editorial-image-wrap">
            <motion.div
              className="dl-editorial-image-motion"
              initial={reducedMotion ? false : { scale: 1.12 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: reducedMotion ? 0 : 1.4,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Image
                src={`/images/brand/${photo}.webp`}
                alt=""
                fill
                sizes="(max-width: 600px) 92vw, (max-width: 1000px) 50vw, 65vw"
                className="dl-editorial-image"
              />
            </motion.div>
          </div>

          <div className="dl-editorial-shade" />

          <div className="dl-editorial-card-content">
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>

            <span className="dl-editorial-arrow">
              <ArrowUpRight aria-hidden="true" />
            </span>
          </div>
        </Link>
      </motion.article>
    ))}
  </div>
</section>

        <section className="sand" id="business">
          <div className="wrap block split">
            <div className="dl-v2-business-intro dl-v3-business-intro">
  <h2>
    Run your business.
    <br />
    <em>Not your waiting room.</em>
  </h2>

  <p>
    Bring appointments, walk-ins, staff schedules
    and customer queues into one connected workspace.
    Spend less time coordinating and more time
    serving your customers.
  </p>

  <div className="dl-v3-business-actions">
    <Link href="/sign-in" className="btn solid">
      Get your business started
      <ArrowRight />
    </Link>

    <a
      href="https://wa.me/233549984292?text=Hello%20Dayloop%2C%20I%20would%20like%20a%20walkthrough%20for%20my%20business."
      target="_blank"
      rel="noopener noreferrer"
      className="dl-v3-walkthrough"
    >
      Request a walkthrough
      <ArrowUpRight />
    </a>
  </div>
</div>
<BusinessExperience />
          </div>
        </section>
        <section id="business-tools" className="wrap block">

          <h2>
            Built around the way you work.
          </h2>
          <div className="grid3 dl-premium-benefits dl-v2-benefits dl-v3-benefits">
  {[
    {
      icon: Users,
      title: "Organize customer flow",
      description:
        "Manage appointments and walk-ins from one connected workspace.",
    },
    {
      icon: Clock3,
      title: "Make waiting more convenient",
      description:
        "Let customers join queues remotely and follow their progress.",
    },
    {
      icon: CalendarDays,
      title: "Coordinate your team",
      description:
        "Manage professionals, services, working hours and branches.",
    },
    {
      icon: ChartNoAxesCombined,
      title: "Understand your busiest hours",
      description:
        "Use business activity and service trends to inform your decisions.",
    },
  ].map((item, index) => {
    const Icon = item.icon;

    return (
      <motion.article
        key={item.title}
        initial={
          reducedMotion
            ? false
            : { opacity: 0, y: 20 }
        }
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{
          duration: reducedMotion ? 0 : 0.6,
          delay: reducedMotion ? 0 : index * 0.08,
        }}
      >
        <Icon aria-hidden="true" />
        <h3>{item.title}</h3>
        <p>{item.description}</p>
      </motion.article>
    );
  })}
</div>

        </section>
        <BusinessOnboarding />
<FoundingPartners />
<LandingFAQ />
      <SupportSection />
<CinematicClosing />
      </main>
      <footer className="ink dl-footer">
  <motion.div
  className="wrap dl-footer-grid"
  initial={reducedMotion ? false : { opacity: 0, y: 20 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true, amount: 0.1 }}
  transition={{
    duration: reducedMotion ? 0 : 0.7,
  }}
>
    <div className="dl-footer-brand">
      <Logo />

      <p>
        Helping people reclaim their time and businesses
        create better customer experiences.
      </p>

      <button
        className="btn outline"
        onClick={() => launch()}
      >
        Try the demo <ArrowUpRight />
      </button>
    </div>

    <div className="dl-footer-column">
      <h3>Discover</h3>
      <Link href="/discover">Explore businesses</Link>
      <a href="#how">How it works</a>
      <a href="#faq">Frequently asked questions</a>
    </div>

    <div className="dl-footer-column">
      <h3>For businesses</h3>
      <a href="#business">Business solutions</a>
      <a href="#business-tools">Business tools</a>
<a href="#partners">Become a partner</a>
      <Link href="/sign-in">Get started</Link>
    </div>

    <div className="dl-footer-column">
      <h3>Your account</h3>
      <Link href="/sign-in">Sign in</Link>
      <Link href="/account">My account</Link>
      <Link href="/bookings">My bookings</Link>
    </div>
  <div className="dl-footer-column dl-footer-contact">
  <h3>Support</h3>

  <a
    href="https://wa.me/233549984292"
    target="_blank"
    rel="noopener noreferrer"
  ><WhatsAppIcon className="dl-footer-whatsapp-icon" />
    Contact support
  </a>

  <a
    href="https://wa.me/233549984292?text=Hello%20Dayloop%2C%20I%20would%20like%20a%20product%20walkthrough."
    target="_blank"
    rel="noopener noreferrer"
  >
    Request a walkthrough
  </a>

  <a href="tel:+233549984292">
    Call support
  </a>

  <a href="#support">
    Help centre
  </a>
</div></motion.div>

  <div className="wrap dl-footer-bottom">
    <span>
      &copy; {new Date().getFullYear()} Dayloop.
      All rights reserved.
    </span>

    <a href="#home">Back to top &uarr;</a>
  </div>
</footer>
      {demo && <Booking {...demo} close={() => setDemo(null)} />}
    </div>
  );
}

"use client";
import { useTheme } from "@/components/Theme";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Ticket,
  Menu,
  X,
  MapPin,
  Scissors,
  Bell,
  Store,
  Sun,
  Moon,
} from "lucide-react";
import { Booking, shops, type Mode } from "@/components/Booking";
import Scene from "@/components/Scene";
const steps = [
  [
    Store,
    "Find your spot",
    "Choose a shop, a service and the person you want to see.",
  ],
  [
    CalendarDays,
    "Pick your time",
    "Join the line today or reserve a time that suits you.",
  ],
  [
    Bell,
    "Arrive on cue",
    "Follow your ticket and head over when your turn is close.",
  ],
] as const;
const questions = [
  [
    "Can I try it without an account?",
    "Yes. Choose either booking option to try the demo. All businesses, prices and waiting times are examples.",
  ],
  [
    "How does the wait estimate work?",
    "The demo uses ten minutes per customer. The planned live estimate will account for work in progress, service lengths, appointments and breaks.",
  ],
  [
    "Can I book a specific barber?",
    "Yes. Pick a business and choose a professional before selecting your appointment time in the demo.",
  ],
  [
    "Can my business start accepting bookings?",
    "This preview is for exploring the experience. Shop onboarding, real bookings and payments are not enabled yet.",
  ],
];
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
      <header>
        <div className="wrap nav">
          <Logo />
          <nav
            className={open ? "expanded" : ""}
            onClick={() => setOpen(false)}
          >
            <a href="#how">How it works</a>
            <a href="#explore">Explore shops</a>
            <a href="#business">For businesses</a>
            <a href="#pricing">Pricing</a>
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
          <div className="intro">
            <small>
              <i /> QUEUES &amp; APPOINTMENTS
            </small>
            <h1>
              Skip the wait.
              <br />
              <em>Keep your day.</em>
            </h1>
            <p>
              Join a barber or salon queue from anywhere, book ahead and see
              when it’s your turn.
            </p>
            <div className="actions">
              <button className="btn accent" onClick={() => launch()}>
                Join a queue <ArrowRight />
              </button>
              <button
                className="btn outline"
                onClick={() => launch("appointment")}
              >
                <CalendarDays />
                Book ahead
              </button>
            </div>
            <div className="caption">Interactive demo · No account needed</div>
          </div>
          <Scene />
        </section>
        <section id="how" className="ink">
          <div className="wrap block">
            <small>HOW IT WORKS</small>
            <h2>
              Keep your place. <em>Go live your day.</em>
            </h2>
            <div className="grid3">
              {steps.map(([Icon, title, body], i) => (
                <article key={title}>
                  <div className="row">
                    <Icon />
                    <span>0{i + 1}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="explore" className="wrap block">
          <small>EXPLORE / SAMPLE SHOPS</small>
          <h2>
            Where are you <em>headed?</em>
          </h2>
          <div className="shops">
            {shops.map((s, i) => (
              <button key={s.name} onClick={() => launch("queue", i)}>
                <Scissors />
                <span>
                  <b>{s.name}</b>
                  <span className="location">
                    <MapPin />
                    {s.area} · {s.ahead * 10} min wait
                  </span>
                </span>
                <ArrowUpRight />
              </button>
            ))}
          </div>
        </section>
        <section className="sand" id="business">
          <div className="wrap block split">
            <div>
              <small>FOR BUSINESSES</small>
              <h2>
                One chair.
                <br />
                <em>One clear schedule.</em>
              </h2>
              <p>
                See walk-ins and appointments side by side. Give each barber
                their own line and keep customers informed as the day changes.
              </p>
              <a href="#pricing" className="btn solid">
                Explore plans <ArrowRight />
              </a>
            </div>
            <div className="schedule">
              <small>SUNDAY BARBERS / SAMPLE DAY</small>
              <h3>Michael’s chair</h3>
              {["In service", "Walk-in", "Appointment", "Walk-in"].map(
                (item, i) => (
                  <div className="row" key={i}>
                    <span>#{21 + i}</span>
                    <b>{item}</b>
                    <span>{["10:00", "10:20", "10:45", "11:15"][i]}</span>
                  </div>
                ),
              )}
            </div>
          </div>
        </section>
        <section id="pricing" className="wrap block">
          <small>PROPOSED MONTHLY PRICING</small>
          <h2>
            Room to <em>grow.</em>
          </h2>
          <div className="grid3">
            {["Starter", "Standard", "Professional"].map((name, i) => (
              <article key={name}>
                <h3>{name}</h3>
                <strong>GH₵{50 * 2 ** i}</strong>
                <p>
                  {
                    [
                      "1 professional",
                      "Up to 5 professionals",
                      "Up to 15 professionals",
                    ][i]
                  }
                </p>
              </article>
            ))}
          </div>
        </section>
        <section className="wrap block split faq">
          <h2>
            Good to <em>know.</em>
          </h2>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="ink">
        <div className="wrap nav">
          <Logo />
          <button className="btn accent" onClick={() => launch()}>
            Try the demo <Ticket />
          </button>
        </div>
      </footer>
      {demo && <Booking {...demo} close={() => setDemo(null)} />}
    </div>
  );
}

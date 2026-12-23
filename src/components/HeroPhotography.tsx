"use client";

import Image from "next/image";
import HeroNotification from "./HeroNotification";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  BellRing,
  Clock3,
  Scissors,
  Ticket,
  Users,
  Pause,
  Play,
  MapPin,
  CheckCircle2,
} from "lucide-react";

const stages = [
  {
    label: "Book",
    background: "/images/brand/category-beauty.webp",
    position: "center 40%",
    title: "Book your next visit.",
    description: "Choose a service and a time that works for you.",
    icon: CalendarDays,
  },
  {
    label: "Join queue",
    background: "/images/brand/category-barber.webp",
    position: "center 45%",
    title: "Keep your place.",
    description: "Join a live queue without waiting at the shop.",
    icon: Ticket,
  },
  {
    label: "Track",
    background: "/images/brand/hero-relax.webp",
    position: "center 40%",
    title: "Arrive on cue.",
    description: "Follow your progress and know when it is your turn.",
    icon: BellRing,
  },
];

export default function HeroPhotography() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (paused || reducedMotion !== false) return;

    const timer = window.setTimeout(() => {
      setActive((current) => (current + 1) % stages.length);
    }, 7000);

    return () => window.clearTimeout(timer);
  }, [active, paused, reducedMotion]);

  function selectStage(index: number) {
    setActive(index);
    setPaused(true);
  }

  return (
    <div className={`dl-product-hero ${paused ? "is-paused" : ""}`}>
      <div className="dl-context-backgrounds" aria-hidden="true">
        {stages.map((stage, index) => (
          <div
            key={stage.label}
            className={`dl-context-background ${
              active === index ? "is-active" : ""
            }`}
          >
            <Image
              src={stage.background}
              alt=""
              fill
              priority={index === 0}
              sizes="(max-width: 800px) 92vw, 50vw"
              className="dl-product-hero-background"
              style={{ objectPosition: stage.position }}
            />
          </div>
        ))}
      </div>

      <div className="dl-product-hero-overlay" />

      <div className="dl-product-hero-top">
        <span className="dl-product-live">
          <span />
          Interactive preview
        </span>

        {!reducedMotion && (
          <button
            type="button"
            className="dl-product-pause"
            aria-label={paused ? "Play preview" : "Pause preview"}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
        )}
      </div>

      <div className="dl-phone-area">
        <HeroNotification stage={active} paused={paused} />
        <div className="dl-phone">
          <div className="dl-phone-screen">
            <div className="dl-phone-camera" />

            <div className="dl-phone-header">
              <strong>Dayloop<span>.</span></strong>
              <BellRing aria-hidden="true" />
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                className="dl-phone-content"
                initial={
                  reducedMotion
                    ? false
                    : { opacity: 0, y: 12 }
                }
                animate={{ opacity: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  y: reducedMotion ? 0 : -8,
                }}
                transition={{
                  duration: reducedMotion ? 0 : 0.25,
                }}
              >
                {active === 0 && (
                  <>
                    <h3>Book a visit</h3>
                    <p>Find a time that suits your day.</p>

                    <div className="dl-phone-business">
                      <div className="dl-phone-service-icon">
                        <Scissors />
                      </div>
                      <div>
                        <b>Haircut & grooming</b>
                        <small>
                          <MapPin /> Local barbershop
                        </small>
                      </div>
                    </div>

                    <div className="dl-phone-detail">
                      <span>Selected service</span>
                      <b>Classic haircut</b>
                    </div>

                    <div className="dl-phone-detail">
                      <span>Professional</span>
                      <b>Available barber</b>
                    </div>

                    <div className="dl-phone-detail">
                      <span>Appointment time</span>
                    </div>

                    <div className="dl-phone-times">
                      <span>10:00</span>
                      <span className="selected">10:30</span>
                      <span>11:00</span>
                    </div>

                    <button
                      type="button"
                      className="dl-phone-action"
                      onClick={() => selectStage(1)}
                    >
                      See live queue <ArrowRight />
                    </button>
                  </>
                )}

                {active === 1 && (
                  <>
                    <h3>Join the queue</h3>
                    <p>Your place, wherever you are.</p>

                    <div className="dl-phone-ticket">
                      <Ticket />
                      <small>YOUR DIGITAL TICKET</small>
                      <strong>A-024</strong>
                      <span>
                        <CheckCircle2 /> Queue joined
                      </span>
                    </div>

                    <div className="dl-phone-metrics">
                      <div>
                        <Users />
                        <strong>3</strong>
                        <small>People ahead</small>
                      </div>
                      <div>
                        <Clock3 />
                        <strong>12m</strong>
                        <small>Est. wait</small>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="dl-phone-action"
                      onClick={() => selectStage(2)}
                    >
                      Track my queue <ArrowRight />
                    </button>
                  </>
                )}

                {active === 2 && (
                  <>
                    <h3>Your live queue</h3>
                    <p>We will keep you updated.</p>

                    <div className="dl-phone-arrival">
                      <div className="dl-phone-arrival-icon">
                        <BellRing />
                      </div>
                      <strong>You are next!</strong>
                      <span>Ticket A-024</span>
                    </div>

                    <div className="dl-phone-detail">
                      <span>Estimated wait</span>
                      <b>2 minutes</b>
                    </div>

                    <div className="dl-phone-progress">
                      <motion.span
                        initial={{
                          width: reducedMotion ? "92%" : "30%",
                        }}
                        animate={{ width: "92%" }}
                        transition={{
                          duration: reducedMotion ? 0 : 1.4,
                          ease: "easeOut",
                        }}
                      />
                    </div>

                    <div className="dl-phone-notice">
                      <Check />
                      <span>
                        Get ready. Your turn is almost here.
                      </span>
                    </div>

                    <button
                      type="button"
                      className="dl-phone-action"
                      onClick={() => selectStage(0)}
                    >
                      Replay experience <ArrowRight />
                    </button>
                  </>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="dl-phone-footer">
              Illustrative product preview
            </div>
          </div>
        </div>
      </div>

      <div className="dl-product-hero-bottom">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
          >
            <h3>{stages[active].title}</h3>
            <p>{stages[active].description}</p>
          </motion.div>
        </AnimatePresence>

        <div
          className="dl-product-stage-controls"
          role="group"
          aria-label="Product preview stages"
        >
          {stages.map((stage, index) => {
            const Icon = stage.icon;

            return (
              <button
                key={stage.label}
                type="button"
                aria-pressed={active === index}
                className={active === index ? "is-active" : ""}
                onClick={() => selectStage(index)}
              >
                <Icon aria-hidden="true" />
                {stage.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
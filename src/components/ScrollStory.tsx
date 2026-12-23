"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import {
  CalendarDays,
  Ticket,
  BellRing,
  Scissors,
  CheckCircle2,
  Clock3,
  Users,
  ArrowRight,
} from "lucide-react";

const chapters = [
  {
    title: "Book on your terms.",
    description:
      "Choose your service, preferred professional and appointment time. Plan your visit around your day, not the other way around.",
    image: "/images/brand/category-beauty.webp",
    icon: CalendarDays,
    benefit: "Your schedule. Your choice.",
  },
  {
    title: "Skip the waiting room.",
    description:
      "Join a live queue remotely, receive your digital ticket and see how many customers are ahead of you.",
    image: "/images/brand/category-barber.webp",
    icon: Ticket,
    benefit: "Keep your place from anywhere.",
  },
  {
    title: "Arrive on cue.",
    description:
      "Follow your queue progress and get ready when your turn approaches. Spend your waiting time doing something that matters.",
    image: "/images/brand/hero-relax.webp",
    icon: BellRing,
    benefit: "Less waiting. More living.",
  },
];

function ProductScreen({ stage }: { stage: number }) {
  const reduced = useReducedMotion();

  return (
    <div className="dl-story-phone">
      <div className="dl-story-screen">
        <div className="dl-story-camera" />

        <div className="dl-story-app-header">
          <strong>Dayloop<span>.</span></strong>
          <BellRing size={19} />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stage}
            className="dl-story-app-content"
            initial={reduced ? false : { opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -10 }}
            transition={{ duration: reduced ? 0 : 0.3 }}
          >
            {stage === 0 && (
              <>
                <h3>Book a visit</h3>
                <p>Choose your next experience.</p>

                <div className="dl-story-service">
                  <Scissors />
                  <div>
                    <strong>Classic haircut</strong>
                    <small>30 minutes</small>
                  </div>
                </div>

                <div className="dl-story-field">
                  <small>Professional</small>
                  <strong>Available barber</strong>
                </div>

                <div className="dl-story-field">
                  <small>Appointment time</small>
                </div>

                <div className="dl-story-times">
                  <span>10:00</span>
                  <span className="selected">10:30</span>
                  <span>11:00</span>
                </div>

                <div className="dl-story-success">
                  <CheckCircle2 />
                  Appointment confirmed
                </div>
              </>
            )}

            {stage === 1 && (
              <>
                <h3>Your digital ticket</h3>
                <p>Your place is reserved.</p>

                <div className="dl-story-ticket">
                  <Ticket />
                  <small>Ticket number</small>
                  <strong>A-024</strong>
                  <span>Queue joined</span>
                </div>

                <div className="dl-story-metrics">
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
              </>
            )}

            {stage === 2 && (
              <>
                <h3>Your live queue</h3>
                <p>Your turn is approaching.</p>

                <div className="dl-story-arrival">
                  <BellRing />
                  <strong>You&apos;re next!</strong>
                  <span>Ticket A-024</span>
                </div>

                <div className="dl-story-field">
                  <small>Estimated wait</small>
                  <strong>2 minutes</strong>
                </div>

                <div className="dl-story-queue-progress">
                  <motion.span
                    initial={{ width: reduced ? "92%" : "25%" }}
                    animate={{ width: "92%" }}
                    transition={{
                      duration: reduced ? 0 : 1.5,
                      ease: "easeOut",
                    }}
                  />
                </div>

                <div className="dl-story-success">
                  <CheckCircle2 />
                  Get ready for your visit
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="dl-story-app-footer">
          Illustrative product preview
        </div>
      </div>
    </div>
  );
}

function StoryVisual({ stage }: { stage: number }) {
  return (
    <div className="dl-story-visual">
      <div className="dl-story-backgrounds" aria-hidden="true">
        {chapters.map((chapter, index) => (
          <div
            key={chapter.title}
            className={`dl-story-background ${
              stage === index ? "is-active" : ""
            }`}
          >
            <Image
              src={chapter.image}
              alt=""
              fill
              sizes="(max-width: 800px) 90vw, 50vw"
            />
          </div>
        ))}
      </div>

      <div className="dl-story-shade" />

      <div className="dl-story-visual-label">
        <span />
        Product walkthrough
      </div>

      <ProductScreen stage={stage} />

      <div className="dl-story-visual-caption">
        {chapters[stage].benefit}
      </div>
    </div>
  );
}

export default function ScrollStory() {
  const storyRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState(0);
  const reduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: storyRef,
    offset: ["start center", "end center"],
  });

  useMotionValueEvent(scrollYProgress, "change", (value) => {
    const next = Math.min(
      chapters.length - 1,
      Math.max(0, Math.floor(value * chapters.length))
    );

    setStage(next);
  });

  return (
    <section id="how" className="ink dl-scroll-story">
      <div className="wrap dl-story-wrap">
        <div className="dl-story-heading">
          <motion.h2
            initial={reduced ? false : { opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: reduced ? 0 : 0.7 }}
          >
            Your next visit,<br />
            <em>made simple.</em>
          </motion.h2>

          <p>
            From finding your next experience to knowing
            exactly when to arrive.
          </p>
        </div>

        <div className="dl-story-layout" ref={storyRef}>
          <div className="dl-story-chapters">
            <div className="dl-story-rail" aria-hidden="true">
              <motion.span
                style={{ scaleY: scrollYProgress }}
              />
            </div>

            {chapters.map((chapter, index) => {
              const Icon = chapter.icon;

              return (
                <article
                  key={chapter.title}
                  className={`dl-story-chapter ${
                    stage === index ? "is-active" : ""
                  }`}
                >
                  <motion.div
                    className="dl-story-chapter-inner"
                    initial={
                      reduced ? false : { opacity: 0, y: 25 }
                    }
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: reduced ? 0 : 0.65,
                    }}
                  >
                    <div className="dl-story-chapter-icon">
                      <Icon />
                    </div>

                    <span className="dl-story-number">
                      0{index + 1} / 03
                    </span>

                    <h3>{chapter.title}</h3>
                    <p>{chapter.description}</p>

                    <div className="dl-story-benefit">
                      <CheckCircle2 />
                      {chapter.benefit}
                    </div>
                  </motion.div>

                  <div className="dl-story-mobile-visual">
                    <StoryVisual stage={index} />
                  </div>
                </article>
              );
            })}
          </div>

          <div className="dl-story-sticky-column">
            <div className="dl-story-sticky">
              <StoryVisual stage={stage} />

              <div className="dl-story-stage-indicators">
                {chapters.map((chapter, index) => (
                  <span
                    key={chapter.title}
                    className={stage === index ? "is-active" : ""}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <a href="#explore" className="dl-story-next">
          Discover your next experience <ArrowRight />
        </a>
      </div>
    </section>
  );
}

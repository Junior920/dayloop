"use client";

import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Ticket, Clock, CheckCircle2, ArrowRight, RotateCcw } from "lucide-react";

export default function QueueExperience() {
  const [ahead, setAhead] = useState(3);
  const reducedMotion = useReducedMotion();

  const status =
    ahead === 0
      ? "It's your turn!"
      : ahead === 1
        ? "You're next. Get ready."
        : "You're getting closer to your turn.";

  return (
    <section className="dl-queue-experience" id="experience">
      <div className="wrap block dl-experience-layout">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: reducedMotion ? 0 : 0.6 }}
          className="dl-experience-copy"
        >
          <h2>
            Your turn.
            <br />
            <em>Without the wait.</em>
          </h2>

          <p>
            No more standing in line wondering when it will be
            your turn. Follow your queue, see your estimated
            waiting time and plan your day with confidence.
          </p>

          <p>
            Try the interactive ticket to see how it works.
          </p>
        </motion.div>

        <motion.div
          className="dl-experience-stage"
          initial={reducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: reducedMotion ? 0 : 0.7 }}
        >
          <div className="dl-live-ticket">
            <div className="dl-live-ticket-header">
              <span>Your digital ticket</span>
              <Ticket aria-hidden="true" />
            </div>

            <div className="dl-ticket-number">A-024</div>

            <div className="dl-ticket-metrics">
              <div>
                <span>People ahead</span>
                <strong>{ahead}</strong>
              </div>

              <div>
                <span>Estimated wait</span>
                <strong>{ahead === 0 ? "Now" : `${ahead * 4} min`}</strong>
              </div>
            </div>

            <div
              className="dl-ticket-progress"
              role="progressbar"
              aria-label="Queue progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={100 - ahead * 20}
            >
              <motion.div
                initial={false}
                animate={{ width: `${100 - ahead * 20}%` }}
                transition={{ duration: reducedMotion ? 0 : 0.6 }}
              />
            </div>

            <div className="dl-ticket-status" aria-live="polite">
              {ahead === 0 ? <CheckCircle2 /> : <Clock />}

              <AnimatePresence mode="wait">
                <motion.span
                  key={status}
                  initial={reducedMotion ? false : { opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.18 }}
                >
                  {status}
                </motion.span>
              </AnimatePresence>
            </div>

            <motion.button
              type="button"
              className="dl-ticket-button"
              whileTap={reducedMotion ? undefined : { scale: 0.97 }}
              onClick={() => setAhead((n) => n === 0 ? 3 : n - 1)}
            >
              {ahead === 0 ? "Restart demonstration" : "Simulate queue progress"}
              {ahead === 0 ? <RotateCcw /> : <ArrowRight />}
            </motion.button>
          </div>

          <p className="dl-simulation-note">
            Interactive simulation. Not a real booking.
          </p>
        </motion.div>
      </div>
    </section>
  );
}
"use client";

import { Check, Minus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

const traditional = [
  "Travel before knowing availability",
  "Wait without knowing when it's your turn",
  "Manage customers manually",
];

const dayloop = [
  "Book or join a queue remotely",
  "Follow your queue progress",
  "Manage appointments and walk-ins together",
];

export default function ValueComparison() {
  const reduced = useReducedMotion();

  return (
    <section
      className="dl-v3-value"
      aria-labelledby="value-heading"
    >
      <div className="wrap">
        <motion.div
          className="dl-v3-value-heading"
          initial={reduced ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: reduced ? 0 : 0.65 }}
        >
          <h2 id="value-heading">
            Your time is worth
            <br />
            more than <em>waiting.</em>
          </h2>

          <p>
            A better experience for customers.
            A more organized day for businesses.
          </p>
        </motion.div>

        <div className="dl-v3-comparison">
          <div className="dl-v3-comparison-before">
            <h3>The usual way</h3>

            <ul>
              {traditional.map((item) => (
                <li key={item}>
                  <Minus aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="dl-v3-comparison-after">
            <h3>With Dayloop</h3>

            <ul>
              {dayloop.map((item) => (
                <li key={item}>
                  <Check aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="dl-v3-value-closing">
          Less uncertainty. More control over your day.
        </p>
      </div>
    </section>
  );
}
"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CalendarCheck, Ticket, BellRing } from "lucide-react";

const notifications = [
  {
    icon: CalendarCheck,
    title: "Appointment confirmed",
    description: "Today, 10:30 AM",
  },
  {
    icon: Ticket,
    title: "You're in the queue",
    description: "Your ticket is A-024",
  },
  {
    icon: BellRing,
    title: "Your turn is approaching",
    description: "Estimated wait: 2 minutes",
  },
];

export default function HeroNotification({
  stage,
  paused,
}: {
  stage: number;
  paused: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const item = notifications[stage];
  const Icon = item.icon;

  return (
    <div
      className={`dl-v2-notification-position ${
        paused ? "is-paused" : ""
      }`}
      aria-hidden="true"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={stage}
          className="dl-v2-notification"
          initial={
            reducedMotion
              ? false
              : { opacity: 0, x: 18, y: 10, scale: 0.95 }
          }
          animate={{
            opacity: 1,
            x: 0,
            y: 0,
            scale: 1,
          }}
          exit={{
            opacity: 0,
            x: reducedMotion ? 0 : -12,
          }}
          transition={{
            duration: reducedMotion ? 0 : 0.4,
            ease: "easeOut",
          }}
        >
          <div className="dl-v2-notification-icon">
            <Icon />
          </div>

          <div>
            <strong>{item.title}</strong>
            <p>{item.description}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
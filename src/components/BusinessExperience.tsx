"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from "motion/react";
import {
  CalendarDays,
  Users,
  Clock3,
  CheckCircle2,
  Ticket,
  BellRing,
  Pause,
  Play,
  Activity,
} from "lucide-react";

const snapshots = [
  {
    appointments: 24,
    queue: 8,
    wait: 12,
    title: "New appointment confirmed",
    detail: "Haircut · 10:30 AM",
    icon: CalendarDays,
    bars: [24, 38, 30, 52, 44, 72, 60, 88, 65, 94, 76, 58],
  },
  {
    appointments: 25,
    queue: 9,
    wait: 14,
    title: "Customer joined the queue",
    detail: "Digital ticket A-025",
    icon: Ticket,
    bars: [24, 38, 30, 52, 44, 72, 60, 88, 65, 94, 76, 72],
  },
  {
    appointments: 25,
    queue: 8,
    wait: 10,
    title: "Service completed",
    detail: "Ticket A-017",
    icon: CheckCircle2,
    bars: [24, 38, 30, 52, 44, 72, 60, 88, 65, 94, 82, 85],
  },
  {
    appointments: 26,
    queue: 7,
    wait: 8,
    title: "Next customer notified",
    detail: "Ticket A-018",
    icon: BellRing,
    bars: [24, 38, 30, 52, 44, 72, 60, 88, 65, 94, 90, 96],
  },
];

export default function BusinessExperience() {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.35 });
  const reduced = useReducedMotion();

  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!visible || paused || reduced !== false) return;

    const timer = window.setInterval(() => {
      setActive((current) =>
        (current + 1) % snapshots.length
      );
    }, 4500);

    return () => window.clearInterval(timer);
  }, [visible, paused, reduced]);

  const current = snapshots[active];

  const metrics = [
    {
      label: "Appointments",
      value: current.appointments.toString(),
      icon: CalendarDays,
    },
    {
      label: "In queue",
      value: String(current.queue).padStart(2, "0"),
      icon: Users,
    },
    {
      label: "Average wait",
      value: `${current.wait}m`,
      icon: Clock3,
    },
  ];

  return (
    <motion.div
      ref={ref}
      className="dl-live-workspace"
      initial={reduced ? false : { opacity: 0, y: 35 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: reduced ? 0 : 0.8 }}
    >
      <div className="dl-live-header">
        <div>
          <h3>Your workspace</h3>
          <p>Today&apos;s business activity</p>
        </div>

        <div className="dl-live-controls">
          <span className="dl-live-status">
            <i />
            Simulation
          </span>

          {!reduced && (
            <button
              type="button"
              onClick={() => setPaused(!paused)}
              aria-label={
                paused ? "Play simulation" : "Pause simulation"
              }
              className="dl-live-pause"
            >
              {paused ? <Play /> : <Pause />}
            </button>
          )}
        </div>
      </div>

      <div className="dl-live-metrics">
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <div
              key={metric.label}
              className="dl-live-metric"
            >
              <Icon />

              <div className="dl-live-value">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.strong
                    key={metric.value}
                    initial={
                      reduced ? false : { opacity: 0, y: 8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={{
                      opacity: 0,
                      y: reduced ? 0 : -8,
                    }}
                    transition={{
                      duration: reduced ? 0 : 0.2,
                    }}
                  >
                    {metric.value}
                  </motion.strong>
                </AnimatePresence>
              </div>

              <span>{metric.label}</span>
            </div>
          );
        })}
      </div>

      <div className="dl-live-chart">
        <div className="dl-live-chart-heading">
          <strong>
            <Activity />
            Daily activity
          </strong>
          <span>Today</span>
        </div>

        <div className="dl-live-chart-area" aria-hidden="true">
          {current.bars.map((height, index) => (
            <div className="dl-live-bar-track" key={index}>
              <motion.span
                initial={false}
                animate={{ height: `${height}%` }}
                transition={{
                  duration: reduced ? 0 : 0.9,
                  delay: reduced ? 0 : index * 0.025,
                  ease: "easeOut",
                }}
              />
            </div>
          ))}
        </div>

        <div className="dl-live-chart-times">
          <span>8 AM</span>
          <span>10 AM</span>
          <span>12 PM</span>
          <span>2 PM</span>
          <span>4 PM</span>
        </div>
      </div>

      <div className="dl-live-feed-heading">
        <strong>Recent activity</strong>
        <span>Just now</span>
      </div>

      <div className="dl-live-feed">
        {[0, 1].map((offset) => {
          const item =
            snapshots[
              (active - offset + snapshots.length) %
              snapshots.length
            ];

          const Icon = item.icon;

          return (
            <div className="dl-live-feed-slot" key={offset}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={item.title}
                  className="dl-live-event"
                  initial={
                    reduced
                      ? false
                      : { opacity: 0, x: 10 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  exit={{
                    opacity: 0,
                    x: reduced ? 0 : -10,
                  }}
                  transition={{
                    duration: reduced ? 0 : 0.25,
                  }}
                >
                  <div className="dl-live-event-icon">
                    <Icon />
                  </div>

                  <div className="dl-live-event-text">
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </div>

                  <CheckCircle2
                    className="dl-live-event-check"
                    aria-hidden="true"
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="dl-live-footer">
        <span>Illustrative business activity</span>

        <button
          type="button"
          onClick={() => {
            setPaused(true);
            setActive(
              (value) => (value + 1) % snapshots.length
            );
          }}
        >
          Next event
        </button>
      </div>
    </motion.div>
  );
}

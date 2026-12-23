"use client";

import Link from "next/link";
import {
  Store,
  Users,
  Link2,
  LayoutDashboard,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

const steps = [
  {
    icon: Store,
    title: "Create your business profile",
    description:
      "Add your business details, location, logo and cover photo.",
  },
  {
    icon: Users,
    title: "Set up your services and team",
    description:
      "Configure your services, prices, professionals and working hours.",
  },
  {
    icon: Link2,
    title: "Publish and share",
    description:
      "Share your business link through WhatsApp, Instagram and other channels.",
  },
  {
    icon: LayoutDashboard,
    title: "Manage your day",
    description:
      "Coordinate bookings, queues and your team from your dashboard.",
  },
];

export default function BusinessOnboarding() {
  const reduced = useReducedMotion();

  return (
    <section
      id="get-started"
      className="dl-v3-onboarding"
      aria-labelledby="onboarding-heading"
    >
      <div className="wrap dl-v3-onboarding-layout">
        <div className="dl-v3-onboarding-intro">
          <h2 id="onboarding-heading">
            Your business.
            <br />
            Ready for a <em>better day.</em>
          </h2>

          <p>
            From creating your profile to welcoming
            your first online booking.
          </p>

          <div className="dl-v3-onboarding-actions">
            <Link
              href="/sign-in"
              className="btn accent"
            >
              Set up your business
              <ArrowRight aria-hidden="true" />
            </Link>

            <a
              href="https://wa.me/233549984292?text=Hello%20Dayloop%2C%20I%20need%20help%20setting%20up%20my%20business."
              target="_blank"
              rel="noopener noreferrer"
              className="dl-v3-onboarding-help"
            >
              Need help getting started?
              <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </div>

        <ol className="dl-v3-onboarding-steps">
          {steps.map((step, index) => {
            const Icon = step.icon;

            return (
              <motion.li
                key={step.title}
                initial={
                  reduced
                    ? false
                    : { opacity: 0, y: 15 }
                }
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{
                  once: true,
                  amount: 0.2,
                }}
                transition={{
                  duration: reduced ? 0 : 0.5,
                  delay: reduced ? 0 : index * 0.07,
                }}
              >
                <div className="dl-v3-step-number">
                  {String(index + 1).padStart(2, "0")}
                </div>

                <div className="dl-v3-step-icon">
                  <Icon aria-hidden="true" />
                </div>

                <div className="dl-v3-step-content">
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
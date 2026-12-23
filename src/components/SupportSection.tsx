"use client";
import WhatsAppIcon from "@/components/WhatsAppIcon";

import {
  BookOpen,
  Phone,
  ArrowUpRight,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "motion/react";

const options = [
  {
    icon: BookOpen,
    title: "Getting started",
    description: "Product walkthroughs and business onboarding.",
    href: "https://wa.me/233549984292?text=Hello%20Dayloop%2C%20I%20would%20like%20help%20getting%20started.",
    external: true,
  },
  {
    icon: WhatsAppIcon,
    title: "Chat with support",
    description: "Connect with us on WhatsApp.",
    href: "https://wa.me/233549984292",
    external: true,
  },
  {
    icon: Phone,
    title: "Speak with us",
    description: "Prefer a conversation? Give us a call.",
    href: "tel:+233549984292",
    external: false,
  },
];

export default function SupportSection() {
  const reduced = useReducedMotion();

  return (
    <section
      id="support"
      className="wrap block dl-help-section"
      aria-labelledby="support-heading"
    >
      <motion.div
        className="dl-help-layout"
        initial={reduced ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: reduced ? 0 : 0.65 }}
      >
        <div className="dl-help-intro">
          <h2 id="support-heading">
            How can we help?
          </h2>

          <p>
            Get guidance on using Dayloop, setting up
            your business or resolving an issue.
          </p>
        </div>

        <div className="dl-help-links">
          {options.map((option) => {
            const Icon = option.icon;

            return (
              <a
                key={option.title}
                href={option.href}
                target={option.external ? "_blank" : undefined}
                rel={option.external ? "noopener noreferrer" : undefined}
                className="dl-help-link"
              >
                <Icon
                  className="dl-help-icon"
                  aria-hidden="true"
                />

                <div>
                  <h3>{option.title}</h3>
                  <p>{option.description}</p>
                </div>

                <ArrowUpRight
                  className="dl-help-arrow"
                  aria-hidden="true"
                />
              </a>
            );
          })}
        </div>
      </motion.div>
    </section>
  );
}
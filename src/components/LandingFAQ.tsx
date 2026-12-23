"use client";

import { useState } from "react";
import { Plus, ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

const questions = {
  customers: [
    [
      "Do I need to create an account?",
      "You can explore businesses and try the interactive demo without an account. Sign in when you are ready to make a booking or join a queue.",
    ],
    [
      "How do I join a queue?",
      "Find a participating business, select your service and professional, and join an available queue.",
    ],
    [
      "How are waiting times estimated?",
      "Waiting times depend on queue activity and service duration. Estimates may change throughout the day.",
    ],
    [
      "Can I choose my preferred professional?",
      "Yes. Where available, you can select a professional when arranging your visit.",
    ],
    [
      "Do I need to download an app?",
      "No. You can access Dayloop directly through your web browser.",
    ],
  ],

  businesses: [
    [
      "How do I register my business?",
      "Sign in, create your business profile and configure your services, team and working hours.",
    ],
    [
      "Can I manage multiple branches?",
      "Dayloop supports branch management. Availability may depend on your business plan.",
    ],
    [
      "Can I share my booking link?",
      "Yes. Share your published business link through WhatsApp, Instagram and other channels.",
    ],
    [
      "How much does Dayloop cost?",
      "Contact us for current business plan information and availability.",
    ],
    [
      "Can someone help me set up my business?",
      "Yes. Request a guided walkthrough through our WhatsApp support channel.",
    ],
  ],
};

type Category = keyof typeof questions;

export default function LandingFAQ() {
  const [category, setCategory] =
    useState<Category>("customers");

  const [active, setActive] =
    useState<number | null>(null);

  const reduced = useReducedMotion();

  function changeCategory(value: Category) {
    setCategory(value);
    setActive(null);
  }

  return (
    <section
      id="faq"
      className="wrap block dl-faq dl-v3-faq"
      aria-labelledby="faq-heading"
    >
      <div className="dl-faq-heading">
        <h2 id="faq-heading">
          Good questions.
          <br />
          <em>Clear answers.</em>
        </h2>

        <p>
          Everything you need to know before
          getting started.
        </p>
      </div>

      <div
        className="dl-v3-faq-categories"
        role="group"
        aria-label="FAQ categories"
      >
        <button
          type="button"
          aria-pressed={category === "customers"}
          onClick={() => changeCategory("customers")}
        >
          For customers
        </button>

        <button
          type="button"
          aria-pressed={category === "businesses"}
          onClick={() => changeCategory("businesses")}
        >
          For businesses
        </button>
      </div>

      <div className="dl-faq-list">
        {questions[category].map(
          ([question, answer], index) => {
            const expanded = active === index;
            const id = `${category}-${index}`;

            return (
              <article
                key={id}
                className={`dl-faq-item ${
                  expanded ? "is-open" : ""
                }`}
              >
                <h3>
                  <button
                    type="button"
                    id={`faq-question-${id}`}
                    aria-expanded={expanded}
                    aria-controls={`faq-answer-${id}`}
                    onClick={() =>
                      setActive(expanded ? null : index)
                    }
                  >
                    <span>{question}</span>

                    <span className="dl-faq-icon">
                      <Plus aria-hidden="true" />
                    </span>
                  </button>
                </h3>

                <motion.div
                  id={`faq-answer-${id}`}
                  aria-labelledby={`faq-question-${id}`}
                  aria-hidden={!expanded}
                  initial={false}
                  animate={{
                    height: expanded ? "auto" : 0,
                    opacity: expanded ? 1 : 0,
                  }}
                  transition={{
                    duration: reduced ? 0 : 0.25,
                    ease: "easeInOut",
                  }}
                  className="dl-faq-answer"
                >
                  <p>{answer}</p>
                </motion.div>
              </article>
            );
          }
        )}
      </div>

      <div className="dl-v3-faq-contact">
        <span>Still have a question?</span>

        <a href="#support">
          Get in touch
          <ArrowUpRight aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
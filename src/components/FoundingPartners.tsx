import {
  ArrowUpRight,
  Users,
  Monitor,
  MessageSquare,
} from "lucide-react";

import WhatsAppIcon from "@/components/WhatsAppIcon";

const benefits = [
  {
    icon: Users,
    title: "Personal onboarding assistance",
    description:
      "Get help configuring Dayloop for your business.",
  },
  {
    icon: Monitor,
    title: "Guided product walkthrough",
    description:
      "Explore the tools and understand how they fit your operations.",
  },
  {
    icon: MessageSquare,
    title: "Direct feedback and support",
    description:
      "Share your experience and help us improve Dayloop.",
  },
];

export default function FoundingPartners() {
  return (
    <section
      id="partners"
      className="wrap dl-v3-partners"
      aria-labelledby="partners-heading"
    >
      <div className="dl-v3-partners-panel">
        <div className="dl-v3-partners-intro">
          <span className="dl-v3-partners-label">
            Founding business partners
          </span>

          <h2 id="partners-heading">
            Better business
            <br />
            starts <em>together.</em>
          </h2>

          <p>
            We are inviting local businesses to help
            shape a better way to manage appointments,
            queues and customer experiences.
          </p>

          <a
            href="https://wa.me/233549984292?text=Hello%20Dayloop%2C%20I%20am%20interested%20in%20becoming%20an%20early%20business%20partner."
            target="_blank"
            rel="noopener noreferrer"
            className="btn accent dl-v3-partner-button"
          >
            <WhatsAppIcon />
            Become an early partner
            <ArrowUpRight aria-hidden="true" />
          </a>

          <p className="dl-v3-partners-note">
            Let&apos;s explore how Dayloop can work
            for your business.
          </p>
        </div>

        <div className="dl-v3-partners-benefits">
          {benefits.map((benefit) => {
            const Icon = benefit.icon;

            return (
              <div
                key={benefit.title}
                className="dl-v3-partner-benefit"
              >
                <div className="dl-v3-partner-icon">
                  <Icon aria-hidden="true" />
                </div>

                <div>
                  <h3>{benefit.title}</h3>
                  <p>{benefit.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}